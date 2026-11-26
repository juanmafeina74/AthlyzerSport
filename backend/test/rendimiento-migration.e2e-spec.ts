import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
import { tmpdir } from 'node:os';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { chromium } from 'playwright';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { GlobalExceptionFilter } from '../src/common/global-exception.filter.js';
import { getJwtSecret } from '../src/auth/jwt.config.js';
import { RendimientoService } from '../src/rendimiento/rendimiento.service.js';

const databaseSuite = process.env.TEST_RENDIMIENTO_DB === '1' ? describe : describe.skip;

databaseSuite('Rendimiento: migracion e importacion PostgreSQL aisladas', () => {
  const schema = `rendimiento_test_${randomUUID().replaceAll('-', '')}`;
  let admin: PrismaClient;
  let client: PrismaClient;
  let service: RendimientoService;
  let jugador: number;
  let equipo: number;
  let usuario: number;
  const wellnessHeader = 'Marca de temps,NOMBRE Y APELLIDO,Equipo,CALIDAD DE SUEÑO - Sueño,ESTRÉS - Estrés,FATIGA - Fatiga,DOLOR MUSCULAR - Dolor Muscular,ESTADO DE ÁNIMO,¿TIENES ALGÚN SÍNTOMA DE MALESTAR Ó RESPIRATORIO?,SI TIENES SÍNTOMAS INDICA CUÁL';
  const esfuerzoHeader = 'Marca de temps,NOMBRE Y APELLIDO,EQUIPO,INDICA LA PERCEPCIÓN DE ESFUERZO DEL ENTRENAMIENTO FÍSICO,INDICA LA PERCEPCIÓN DE ESFUERZO DEL ENTRENAMIENTO TÉCNICO - TÁCTICO';
  const fuente = { tipo: 'ESFUERZO' as const, zona_horaria: 'Europe/Madrid', csv: `${esfuerzoHeader}\n20/10/2026 13:28:33,Ana Garcia,Equipo ficticio,2,3` };
  const seleccion = () => ({ numero_fila: 2, id_jugador: jugador, id_equipo: equipo, fecha_registro: '2026-10-20' });

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) loadEnvFile('.env');
    admin = new PrismaClient();
    await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    const url = new URL(process.env.DATABASE_URL!);
    url.searchParams.set('schema', schema);
    const result = spawnSync(process.execPath, [resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url.toString() }, encoding: 'utf8', timeout: 60000,
    });
    if (result.status !== 0) throw new Error('No se pudieron aplicar las migraciones al esquema temporal.');
    client = new PrismaClient({ datasources: { db: { url: url.toString() } } });
    service = new RendimientoService(client as never);
    const rol = await client.rol.create({ data: { nombre: 'admin' } });
    usuario = (await client.usuario.create({ data: { nombre: 'Importador ficticio', email: 'importador@example.invalid', password_hash: 'hash-ficticio', id_rol: rol.id_rol } })).id_usuario;
    const temporada = await client.temporada.create({ data: { nombre: 'Prueba 2026', fecha_inicio: new Date('2026-09-01'), fecha_fin: new Date('2027-06-30'), estado: 'activa' } });
    equipo = (await client.equipo.create({ data: { nombre: 'Equipo ficticio', id_temporada: temporada.id_temporada, fecha_creacion: new Date('2026-09-01') } })).id_equipo;
    jugador = (await client.jugador.create({ data: { nombre: 'Ana', apellidos: 'Garcia', dni: 'TEST-WELLNESS', fecha_nacimiento: new Date('2000-01-01') } })).id_jugador;
    await client.jugador_equipo.create({ data: { id_jugador: jugador, id_equipo: equipo, fecha_inicio: new Date('2026-09-01') } });
  }, 90000);

  beforeEach(async () => {
    await client.wellness_registro.deleteMany();
    await client.esfuerzo_registro.deleteMany();
  });

  afterAll(async () => {
    await client?.$disconnect();
    if (admin) {
      try { await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); }
      finally { await admin.$disconnect(); }
    }
  }, 30000);

  it('importa los dos formularios, lee sus valores y omite la reimportacion', async () => {
    const wellness = { tipo: 'WELLNESS' as const, zona_horaria: 'Europe/Madrid', csv: `${wellnessHeader}\n20/10/2026 12:19:09,Ana Garcia,Equipo ficticio,1,1,4,3,6,No,` };
    for (const data of [fuente, wellness]) {
      const preview = await service.previsualizar(data);
      expect(preview.filas[0]).toMatchObject({ id_jugador: jugador, id_equipo: equipo, errores: [] });
      expect(await service.importar({ ...data, filas: [seleccion()] }, usuario)).toEqual({ importados: 1, duplicados: 0 });
      expect(await service.importar({ ...data, filas: [seleccion()] }, usuario)).toEqual({ importados: 0, duplicados: 1 });
      expect((await service.consultar({ tipo: data.tipo, id_jugador: jugador })).total).toBe(1);
    }
    expect(await client.wellness_registro.findFirst()).toMatchObject({ calidad_sueno: 1, fatiga: 4, estado_animo: 6, tiene_sintomas: false, registrado_por: usuario });
    expect((await client.esfuerzo_registro.findFirst())?.rpe_fisico.toString()).toBe('2');
  });

  it('no duplica ante dos importaciones concurrentes', async () => {
    const results = await Promise.all([service.importar({ ...fuente, filas: [seleccion()] }, usuario), service.importar({ ...fuente, filas: [seleccion()] }, usuario)]);
    expect(results.reduce((total, result) => total + result.importados, 0)).toBe(1);
    expect(await client.esfuerzo_registro.count()).toBe(1);
  });

  it('rechaza un lote invalido sin guardar la primera fila', async () => {
    const csv = `${fuente.csv}\n20/10/2026 14:28:33,Ana Garcia,Equipo ficticio,4,5`;
    await expect(service.importar({ ...fuente, csv, filas: [seleccion(), { ...seleccion(), numero_fila: 3, id_jugador: 999999 }] }, usuario)).rejects.toThrow('no pertenece');
    expect(await client.esfuerzo_registro.count()).toBe(0);
  });

  it('protege el historial contra borrados y cambios de plantilla', async () => {
    await service.importar({ ...fuente, filas: [seleccion()] }, usuario);
    await expect(client.jugador.delete({ where: { id_jugador: jugador } })).rejects.toThrow();
    await expect(client.equipo.delete({ where: { id_equipo: equipo } })).rejects.toThrow();
    await expect(client.usuario.delete({ where: { id_usuario: usuario } })).rejects.toThrow();
    await client.jugador_equipo.updateMany({ data: { activo: false, fecha_fin: new Date('2026-10-21') } });
    expect(await client.esfuerzo_registro.findFirst()).toMatchObject({ id_jugador: jugador, id_equipo: equipo });
    await expect(service.importar({ ...fuente, filas: [seleccion()] }, usuario)).resolves.toMatchObject({ duplicados: 1 });
  });

  it.runIf(process.env.TEST_RENDIMIENTO_BROWSER === '1')('importa ambos CSV desde Chromium en escritorio y movil con API y PostgreSQL reales', async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue(client).compile();
    const app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }));
    app.enableCors({ origin: 'http://localhost:5173' });
    await app.listen(0, '127.0.0.1');
    const api = await app.getUrl();
    const browser = await chromium.launch({ headless: true });
    const jwt = new JwtService();
    const token = (role: string) => jwt.sign({ id_usuario: usuario, nombre: 'Importador ficticio', email: 'importador@example.invalid', role }, { secret: getJwtSecret(), expiresIn: '1h' });
    try {
      for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
        for (const tipo of ['wellness', 'esfuerzo'] as const) {
          await client.wellness_registro.deleteMany();
          await client.esfuerzo_registro.deleteMany();
          const context = await browser.newContext({ viewport });
          await context.addInitScript(user => localStorage.setItem('athlyzer_user', JSON.stringify(user)), { role: 'admin', nombre: 'Importador ficticio', accessToken: token('admin') });
          const page = await context.newPage();
          const pageErrors: string[] = [];
          page.on('pageerror', error => pageErrors.push(error.message));
          await page.route('http://localhost:3000/api/**', async route => {
            const url = new URL(route.request().url());
            await route.fulfill({ response: await route.fetch({ url: `${api}${url.pathname}${url.search}` }) });
          });
          await page.goto(`http://localhost:5173/rendimiento/${tipo}`);
          await page.getByRole('heading', { name: 'Rendimiento', exact: true }).waitFor();
          const csv = tipo === 'wellness'
            ? `${wellnessHeader}\n20/10/2026 12:19:09,Ana Garcia,Equipo ficticio,1,1,4,3,6,No,`
            : fuente.csv;
          await page.getByLabel('Archivo CSV').setInputFiles({ name: `${tipo}.csv`, mimeType: 'text/csv', buffer: Buffer.from(csv) });
          await page.getByLabel('Zona horaria del formulario').fill('Europe/Madrid');
          await page.getByRole('button', { name: 'Previsualizar', exact: true }).click();
          await page.getByText('Lista para importar', { exact: true }).waitFor();
          expect(await page.getByRole('button', { name: 'Confirmar importacion (0)', exact: true }).isDisabled()).toBe(true);
          await page.getByLabel('Importar fila 2', { exact: true }).check();
          const device = viewport.width > 1000 ? 'desktop' : 'mobile';
          await page.screenshot({ path: resolve(tmpdir(), `athlyzer-${tipo}-${device}-preview.png`), fullPage: true });
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
          await page.getByRole('button', { name: 'Confirmar importacion (1)', exact: true }).click();
          await page.getByText('1 respuestas importadas. 0 duplicadas omitidas.', { exact: true }).waitFor();
          await page.locator('section[aria-labelledby="historial-heading"] tbody').getByRole('link', { name: 'Ana Garcia' }).waitFor();
          const registros = tipo === 'wellness' ? await client.wellness_registro.findMany() : await client.esfuerzo_registro.findMany();
          expect(registros).toHaveLength(1);
          expect(registros[0]).toMatchObject({ id_jugador: jugador, id_equipo: equipo, registrado_por: usuario });
          await page.getByRole('button', { name: 'Previsualizar', exact: true }).click();
          await page.getByText('Duplicada', { exact: true }).waitFor();
          expect(await page.getByLabel('Importar fila 2', { exact: true }).isDisabled()).toBe(true);
          expect(pageErrors).toEqual([]);
          await page.unrouteAll({ behavior: 'wait' });
          await context.close();
        }
      }
      const context = await browser.newContext();
      expect((await context.request.get(`${api}/api/rendimiento?tipo=WELLNESS`)).status()).toBe(401);
      expect((await context.request.get(`${api}/api/rendimiento?tipo=WELLNESS`, { headers: { Authorization: `Bearer ${token('usuario')}` } })).status()).toBe(403);
      await context.close();
    } finally {
      await browser.close();
      await app.close();
    }
  }, 120000);
});
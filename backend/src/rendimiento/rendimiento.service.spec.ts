import { RendimientoService } from './rendimiento.service.js';

const header = 'Marca de temps,NOMBRE Y APELLIDO,EQUIPO,INDICA LA PERCEPCIÓN DE ESFUERZO DEL ENTRENAMIENTO FÍSICO,INDICA LA PERCEPCIÓN DE ESFUERZO DEL ENTRENAMIENTO TÉCNICO - TÁCTICO';
const csv = `${header}\n20/10/2026 13:28:33,Ana Garcia,Equipo A,2,3`;
const data = { tipo: 'ESFUERZO' as const, csv, zona_horaria: 'Europe/Madrid' };
const seleccion = { numero_fila: 2, id_jugador: 1, id_equipo: 2, fecha_registro: '2026-10-20' };

function setup() {
  const prisma = {
    jugador: { findMany: vi.fn().mockResolvedValue([{ id_jugador: 1, nombre: 'Ana', apellidos: 'Garcia' }]) },
    equipo: { findMany: vi.fn().mockResolvedValue([{ id_equipo: 2, nombre: 'Equipo A', temporada: { nombre: '2026' } }]) },
    jugador_equipo: { findMany: vi.fn().mockResolvedValue([{ id_jugador: 1, id_equipo: 2, fecha_inicio: new Date('2026-09-01'), fecha_fin: null }]) },
    wellness_registro: { findMany: vi.fn().mockResolvedValue([]), createMany: vi.fn().mockResolvedValue({ count: 1 }) },
    esfuerzo_registro: { findMany: vi.fn().mockResolvedValue([]), createMany: vi.fn().mockResolvedValue({ count: 1 }) },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation(callback => callback(prisma));
  return { prisma, service: new RendimientoService(prisma as any) };
}

describe('RendimientoService', () => {
  it('previsualiza coincidencias exactas sin guardar', async () => {
    const { service, prisma } = setup();
    const result = await service.previsualizar(data);
    expect(result.filas[0]).toMatchObject({ id_jugador: 1, id_equipo: 2, pertenencia_valida: true, duplicada: false });
    expect(prisma.esfuerzo_registro.createMany).not.toHaveBeenCalled();
  });

  it('no resuelve automaticamente nombres ambiguos', async () => {
    const { service, prisma } = setup();
    prisma.jugador.findMany.mockResolvedValue([{ id_jugador: 1, nombre: 'Ana', apellidos: 'Garcia' }, { id_jugador: 3, nombre: 'Ana', apellidos: 'Garcia' }]);
    expect((await service.previsualizar(data)).filas[0].id_jugador).toBeNull();
  });

  it('guarda solo seleccionadas, conserva contexto y usa identidad del servidor', async () => {
    const { service, prisma } = setup();
    expect(await service.importar({ ...data, filas: [seleccion] }, 7)).toEqual({ importados: 1, duplicados: 0 });
    expect(prisma.esfuerzo_registro.createMany).toHaveBeenCalledWith({ skipDuplicates: true, data: [expect.objectContaining({
      id_jugador: 1, id_equipo: 2, registrado_por: 7, rpe_fisico: 2, rpe_tecnico_tactico: 3,
      fecha_respuesta: new Date('2026-10-20T11:28:33Z'), fecha_registro: new Date('2026-10-20'),
    })] });
    expect(prisma.wellness_registro.createMany).not.toHaveBeenCalled();
  });

  it('omite reimportaciones y filas repetidas dentro del archivo', async () => {
    const { service, prisma } = setup();
    const first = await service.previsualizar(data);
    prisma.esfuerzo_registro.findMany.mockResolvedValue([{ clave_origen: first.filas[0].clave_origen }]);
    expect((await service.previsualizar(data)).filas[0].duplicada).toBe(true);
    prisma.esfuerzo_registro.createMany.mockResolvedValue({ count: 0 });
    expect(await service.importar({ ...data, filas: [seleccion] }, 7)).toEqual({ importados: 0, duplicados: 1 });
    const repeated = await service.previsualizar({ ...data, csv: `${csv}\n20/10/2026 13:28:33,Ana Garcia,Equipo A,2,3` });
    expect(repeated.filas[1].duplicada).toBe(true);
  });

  it('rechaza pertenencias fuera de fecha sin escribir', async () => {
    const { service, prisma } = setup();
    prisma.jugador_equipo.findMany.mockResolvedValue([]);
    await expect(service.importar({ ...data, filas: [seleccion] }, 7)).rejects.toThrow('no pertenece');
    expect(prisma.esfuerzo_registro.createMany).not.toHaveBeenCalled();
  });

  it('admite pertenencias historicas finalizadas en la fecha evaluada', async () => {
    const { service, prisma } = setup();
    prisma.jugador_equipo.findMany.mockResolvedValue([{ id_jugador: 1, id_equipo: 2, fecha_inicio: new Date('2026-09-01'), fecha_fin: new Date('2026-10-21') }]);
    await expect(service.importar({ ...data, filas: [seleccion] }, 7)).resolves.toMatchObject({ importados: 1 });
  });

  it('permite corregir el dia evaluado sin cambiar la fecha de envio', async () => {
    const { service, prisma } = setup();
    await service.importar({ ...data, filas: [{ ...seleccion, fecha_registro: '2026-10-19' }] }, 7);
    expect(prisma.esfuerzo_registro.createMany.mock.calls[0][0].data[0].fecha_registro).toEqual(new Date('2026-10-19'));
  });

  it('no escribe nada si alguna seleccion es invalida', async () => {
    const { service, prisma } = setup();
    await expect(service.importar({ ...data, filas: [seleccion, { ...seleccion, numero_fila: 999 }] }, 7)).rejects.toThrow('no es valida');
    expect(prisma.esfuerzo_registro.createMany).not.toHaveBeenCalled();
    await expect(service.importar({ ...data, filas: [seleccion, seleccion] }, 7)).rejects.toThrow('misma fila');
  });
});
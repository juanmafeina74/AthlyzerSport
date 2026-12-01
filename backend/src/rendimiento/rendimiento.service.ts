import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { fechaEvaluada, leerCuestionario, normalizar } from './cuestionario-csv.js';
import { ConsultarRendimientoDto, ImportarRendimientoDto, PrevisualizarRendimientoDto } from './dto/importar-rendimiento.dto.js';

type Database = Pick<Prisma.TransactionClient, 'jugador' | 'equipo' | 'jugador_equipo'>;

@Injectable()
export class RendimientoService {
  constructor(private readonly prisma: PrismaService) {}

  async catalogo(database: Database = this.prisma) {
    const [jugadores, equipos, pertenencias] = await Promise.all([
      database.jugador.findMany({ select: { id_jugador: true, nombre: true, apellidos: true }, orderBy: { apellidos: 'asc' } }),
      database.equipo.findMany({ select: { id_equipo: true, nombre: true, temporada: { select: { nombre: true } } }, orderBy: { nombre: 'asc' } }),
      database.jugador_equipo.findMany({ select: { id_jugador: true, id_equipo: true, fecha_inicio: true, fecha_fin: true } }),
    ]);
    return { jugadores, equipos, pertenencias };
  }

  async previsualizar(data: PrevisualizarRendimientoDto) {
    const catalogo = await this.catalogo();
    const filas = leerCuestionario(data.csv, data.tipo, data.zona_horaria, catalogo);
    const claves = filas.flatMap(fila => fila.clave_origen ? [fila.clave_origen] : []);
    const where = { clave_origen: { in: claves } };
    const existentes = data.tipo === 'WELLNESS'
      ? await this.prisma.wellness_registro.findMany({ where, select: { clave_origen: true } })
      : await this.prisma.esfuerzo_registro.findMany({ where, select: { clave_origen: true } });
    const vistas = new Set(existentes.map(registro => registro.clave_origen));
    return {
      ...catalogo,
      filas: filas.map(fila => {
        const equipos = catalogo.equipos.filter(equipo => normalizar(equipo.nombre) === normalizar(fila.equipo));
        const jugadores = catalogo.jugadores.filter(jugador => normalizar(`${jugador.nombre} ${jugador.apellidos}`) === normalizar(fila.nombre));
        const idEquipo = fila.id_equipo ?? (equipos.length === 1 ? equipos[0].id_equipo : null);
        const idJugador = fila.id_jugador ?? (jugadores.length === 1 ? jugadores[0].id_jugador : null);
        const pertenenciaValida = Boolean(idEquipo && idJugador && fila.fecha_registro && this.pertenece(
          catalogo.pertenencias, idJugador, idEquipo, fechaEvaluada(fila.fecha_registro),
        ));
        const duplicada = Boolean(fila.clave_origen && vistas.has(fila.clave_origen));
        if (fila.clave_origen) vistas.add(fila.clave_origen);
        return { ...fila, id_equipo: idEquipo, id_jugador: idJugador, pertenencia_valida: pertenenciaValida, duplicada };
      }),
    };
  }

  async importar(data: ImportarRendimientoDto, registradoPor: number) {
    const filas = leerCuestionario(data.csv, data.tipo, data.zona_horaria);
    if (new Set(data.filas.map(fila => fila.numero_fila)).size !== data.filas.length) {
      throw new BadRequestException('Has seleccionado la misma fila mas de una vez.');
    }
    return this.prisma.$transaction(async database => {
      const catalogo = await this.catalogo(database);
      const seleccionadas = data.filas.map(seleccion => {
        const fila = filas.find(item => item.numero_fila === seleccion.numero_fila);
        if (!fila || fila.errores.length || !fila.valores || !fila.fecha_respuesta || !fila.clave_origen) {
          throw new BadRequestException(`La fila ${seleccion.numero_fila} no es valida. Vuelve a previsualizar.`);
        }
        const fecha = fechaEvaluada(seleccion.fecha_registro);
        if (!catalogo.jugadores.some(jugador => jugador.id_jugador === seleccion.id_jugador)
          || !catalogo.equipos.some(equipo => equipo.id_equipo === seleccion.id_equipo)
          || !this.pertenece(catalogo.pertenencias, seleccion.id_jugador, seleccion.id_equipo, fecha)) {
          throw new BadRequestException(`Fila ${seleccion.numero_fila}: el jugador no pertenece al equipo en la fecha evaluada.`);
        }
        return { valores: fila.valores, comunes: {
          id_jugador: seleccion.id_jugador, id_equipo: seleccion.id_equipo, fecha_registro: fecha,
          fecha_respuesta: new Date(fila.fecha_respuesta), zona_horaria: data.zona_horaria,
          version_cuestionario: 1, origen: 'CSV', clave_origen: fila.clave_origen, registrado_por: registradoPor,
        } };
      });
      let resultado: { count: number };
      if (data.tipo === 'WELLNESS') {
        const registros = seleccionadas.map(({ comunes, valores }) => {
          if (!('calidad_sueno' in valores)) throw new BadRequestException('Cuestionario incompatible.');
          return { ...comunes, ...valores };
        });
        resultado = await database.wellness_registro.createMany({ data: registros, skipDuplicates: true });
      } else {
        const registros = seleccionadas.map(({ comunes, valores }) => {
          if (!('rpe_fisico' in valores)) throw new BadRequestException('Cuestionario incompatible.');
          return { ...comunes, ...valores };
        });
        resultado = await database.esfuerzo_registro.createMany({ data: registros, skipDuplicates: true });
      }
      return { importados: resultado.count, duplicados: seleccionadas.length - resultado.count };
    });
  }

  async consultar(query: ConsultarRendimientoDto) {
    const where = {
      id_equipo: query.id_equipo, id_jugador: query.id_jugador,
      fecha_registro: query.fecha ? fechaEvaluada(query.fecha) : undefined,
    };
    const args = { where, include: {
      jugador: { select: { id_jugador: true, nombre: true, apellidos: true } },
      equipo: { select: { id_equipo: true, nombre: true, temporada: { select: { nombre: true } } } },
    }, orderBy: [{ fecha_registro: 'desc' as const }, { id: 'desc' as const }], take: 50, skip: (query.pagina ?? 0) * 50 };
    if (query.tipo === 'WELLNESS') {
      const [registros, total] = await Promise.all([
        this.prisma.wellness_registro.findMany(args), this.prisma.wellness_registro.count({ where }),
      ]);
      return { registros, total };
    }
    const [registros, total] = await Promise.all([
      this.prisma.esfuerzo_registro.findMany(args), this.prisma.esfuerzo_registro.count({ where }),
    ]);
    return { registros, total };
  }

  private pertenece(pertenencias: { id_jugador: number; id_equipo: number; fecha_inicio: Date; fecha_fin: Date | null }[], jugador: number, equipo: number, fecha: Date) {
    return pertenencias.some(pertenencia => pertenencia.id_jugador === jugador && pertenencia.id_equipo === equipo
      && pertenencia.fecha_inicio <= fecha && (!pertenencia.fecha_fin || pertenencia.fecha_fin >= fecha));
  }
}
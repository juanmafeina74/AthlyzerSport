import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { parse } from 'csv-parse/sync';
import { DateTime, IANAZone } from 'luxon';

export type TipoCuestionario = 'WELLNESS' | 'ESFUERZO';
export type ValoresWellness = {
  calidad_sueno: number; estres: number; fatiga: number; dolor_muscular: number;
  estado_animo: number; tiene_sintomas: boolean; detalle_sintomas: string | null;
};
export type ValoresEsfuerzo = { rpe_fisico: number; rpe_tecnico_tactico: number };
export type CatalogoParaMapeo = {
  jugadores: { id_jugador: number; nombre: string; apellidos: string }[];
  equipos: { id_equipo: number; nombre: string }[];
};
export type FilaCsv = {
  numero_fila: number; nombre: string; equipo: string; fecha_respuesta: string | null;
  fecha_registro: string | null; clave_origen: string | null;
  valores: ValoresWellness | ValoresEsfuerzo | null; errores: string[];
  id_jugador?: number; id_equipo?: number;
};

const comunes = ['Marca de temps', 'NOMBRE Y APELLIDO', 'Equipo'];
const wellness = ['CALIDAD DE SUEÑO - Sueño', 'ESTRÉS - Estrés', 'FATIGA - Fatiga',
  'DOLOR MUSCULAR - Dolor Muscular', 'ESTADO DE ÁNIMO',
  '¿TIENES ALGÚN SÍNTOMA DE MALESTAR Ó RESPIRATORIO?', 'SI TIENES SÍNTOMAS INDICA CUÁL'];
const esfuerzo = ['INDICA LA PERCEPCIÓN DE ESFUERZO DEL ENTRENAMIENTO FÍSICO',
  'INDICA LA PERCEPCIÓN DE ESFUERZO DEL ENTRENAMIENTO TÉCNICO - TÁCTICO'];

export function normalizar(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function fechaEvaluada(value: string) {
  const fecha = DateTime.fromISO(value, { zone: 'UTC' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !fecha.isValid) {
    throw new BadRequestException('La fecha evaluada no es valida.');
  }
  return fecha.toJSDate();
}

export function leerCuestionario(csv: string, tipo: TipoCuestionario, zona: string, catalogo?: CatalogoParaMapeo): FilaCsv[] {
  if (!IANAZone.isValidZone(zona)) throw new BadRequestException('Selecciona una zona horaria IANA valida.');
  if (Buffer.byteLength(csv, 'utf8') > 50000) throw new BadRequestException('El CSV supera los 50 KB. Divide el archivo.');
  let records: string[][];
  try {
    records = parse(csv, { bom: true, skip_empty_lines: true, trim: true, max_record_size: 10000 }) as string[][];
  } catch {
    throw new BadRequestException('CSV mal formado: comprueba comillas, columnas y separadores por comas.');
  }
  const [headers, ...rows] = records;
  const required = [...comunes, ...(tipo === 'WELLNESS' ? wellness : esfuerzo)];
  const normalized = headers?.map(normalizar) ?? [];
  if (new Set(normalized).size !== normalized.length || required.some(header => !normalized.includes(normalizar(header)))) {
    throw new BadRequestException('Las columnas no corresponden al cuestionario seleccionado o estan duplicadas.');
  }
  if (!rows.length || rows.length > 200) throw new BadRequestException('Selecciona un CSV con entre 1 y 200 respuestas.');
  return rows.map((cells, index) => {
    const get = (header: string) => cells[normalized.indexOf(normalizar(header))]?.trim() ?? '';
    const fila: FilaCsv = { numero_fila: index + 2, nombre: get(comunes[1]), equipo: get(comunes[2]),
      fecha_respuesta: null, fecha_registro: null, clave_origen: null, valores: null, errores: [] };
    try {
      if (!fila.nombre || !fila.equipo) throw new Error('Falta nombre o equipo.');
      const timestamp = get(comunes[0]);
      const fecha = DateTime.fromFormat(timestamp, 'd/M/yyyy H:mm:ss', { zone: zona });
      const components = timestamp.match(/\d+/g)?.map(Number).join(',');
      const parsed = [fecha.day, fecha.month, fecha.year, fecha.hour, fecha.minute, fecha.second].join(',');
      if (!fecha.isValid || components !== parsed || fecha.getPossibleOffsets().length !== 1) {
        throw new Error('Fecha de envio invalida o ambigua por cambio horario.');
      }
      if (!/^\d{1,2}\/\d{1,2}\/\d{4} \d{1,2}:\d{2}:\d{2}$/.test(timestamp)) throw new Error('Usa fecha de envio dia/mes/ano hora:minuto:segundo.');
      const number = (header: string, integer: boolean) => {
        const raw = get(header);
        const valid = integer ? /^\d+$/.test(raw) : /^\d+(?:[.,]\d{1,3})?$/.test(raw);
        const value = Number(raw.replace(',', '.'));
        if (!valid || !Number.isFinite(value) || value > (integer ? 2147483647 : 99999.999)) {
          throw new Error(`Valor numerico invalido: ${header}.`);
        }
        return value;
      };
      if (tipo === 'WELLNESS') {
        const sintomas = normalizar(get(wellness[5]));
        const detalle = get(wellness[6]);
        if (!['SI', 'NO'].includes(sintomas)) throw new Error('Sintomas debe ser Si o No.');
        if (detalle.length > 2000) throw new Error('El detalle de sintomas supera 2000 caracteres.');
        if (sintomas === 'SI' && !detalle) throw new Error('Falta el detalle de sintomas.');
        if (sintomas === 'NO' && detalle) throw new Error('Hay detalle de sintomas con respuesta No; revisa la respuesta.');
        fila.valores = { calidad_sueno: number(wellness[0], true), estres: number(wellness[1], true),
          fatiga: number(wellness[2], true), dolor_muscular: number(wellness[3], true), estado_animo: number(wellness[4], true),
          tiene_sintomas: sintomas === 'SI', detalle_sintomas: detalle || null };
      } else {
        fila.valores = { rpe_fisico: number(esfuerzo[0], false), rpe_tecnico_tactico: number(esfuerzo[1], false) };
      }
      fila.fecha_respuesta = fecha.toUTC().toISO()!;
      fila.fecha_registro = fecha.toISODate()!;
      fila.clave_origen = createHash('sha256').update(JSON.stringify([
        tipo, normalizar(fila.nombre), normalizar(fila.equipo), fila.fecha_respuesta, fila.valores,
      ])).digest('hex');
      
      // Auto-mapeo inteligente: si hay catalogo
      if (catalogo) {
        // Auto-mapear jugador si hay coincidencia única
        const jugadoresCoincidencia = catalogo.jugadores.filter(j =>
          normalizar(`${j.nombre} ${j.apellidos}`) === normalizar(fila.nombre)
        );
        if (jugadoresCoincidencia.length === 1) {
          fila.id_jugador = jugadoresCoincidencia[0].id_jugador;
        }
        
        // Auto-mapear equipo si hay coincidencia única
        const equiposCoincidencia = catalogo.equipos.filter(e =>
          normalizar(e.nombre) === normalizar(fila.equipo)
        );
        if (equiposCoincidencia.length === 1) {
          fila.id_equipo = equiposCoincidencia[0].id_equipo;
        }
      }
    } catch (error) {
      fila.errores.push(error instanceof Error ? error.message : 'Respuesta invalida.');
    }
    return fila;
  });
}
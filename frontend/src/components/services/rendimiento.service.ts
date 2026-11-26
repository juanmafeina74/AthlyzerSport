import { authHeaders } from './auth.service';
import { getApiUrl } from '../../config/api.config';

const API = getApiUrl('rendimiento');
export type TipoCuestionario = 'WELLNESS' | 'ESFUERZO';
export type CatalogoRendimiento = {
  jugadores: { id_jugador: number; nombre: string; apellidos: string }[];
  equipos: { id_equipo: number; nombre: string; temporada: { nombre: string } }[];
  pertenencias: { id_jugador: number; id_equipo: number; fecha_inicio: string; fecha_fin: string | null }[];
};
export type FilaRendimiento = {
  numero_fila: number; nombre: string; equipo: string; fecha_respuesta: string | null;
  fecha_registro: string | null; valores: Record<string, number | boolean | string | null> | null;
  errores: string[]; duplicada: boolean; id_jugador: number | null; id_equipo: number | null;
};
export type SeleccionRendimiento = { numero_fila: number; id_jugador: number; id_equipo: number; fecha_registro: string };
export type RegistroRendimiento = {
  id: number; fecha_registro: string; fecha_respuesta: string; zona_horaria: string;
  jugador: { id_jugador: number; nombre: string; apellidos: string };
  equipo: { id_equipo: number; nombre: string; temporada: { nombre: string } };
  [campo: string]: unknown;
};
export type PrevisualizacionRendimiento = CatalogoRendimiento & { filas: FilaRendimiento[] };
export type FuenteRendimiento = { tipo: TipoCuestionario; csv: string; zona_horaria: string };

async function respuesta<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(body.message) ? body.message.join('. ') : body.message ?? 'No se pudo completar la operacion.');
  return body as T;
}

function post<T>(path: string, data: unknown) {
  return fetch(`${API}/${path}`, { method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(respuesta<T>);
}

export const rendimientoService = {
  catalogo: () => fetch(`${API}/catalogo`, { headers: authHeaders() }).then(respuesta<CatalogoRendimiento>),
  consultar: (tipo: TipoCuestionario, filtros: { equipo: string; jugador: string; fecha: string; pagina: number }) => {
    const query = new URLSearchParams({ tipo, pagina: String(filtros.pagina) });
    if (filtros.equipo) query.set('id_equipo', filtros.equipo);
    if (filtros.jugador) query.set('id_jugador', filtros.jugador);
    if (filtros.fecha) query.set('fecha', filtros.fecha);
    return fetch(`${API}?${query}`, { headers: authHeaders() }).then(respuesta<{ registros: RegistroRendimiento[]; total: number }>);
  },
  previsualizar: (data: FuenteRendimiento) => post<PrevisualizacionRendimiento>('previsualizar', data),
  importar: (data: FuenteRendimiento & { filas: SeleccionRendimiento[] }) => post<{ importados: number; duplicados: number }>('importar', data),
};
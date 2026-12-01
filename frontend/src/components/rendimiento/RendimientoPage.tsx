import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Upload, AlertCircle } from 'lucide-react';
import Button from '../ui/button';
import SearchableSelect from '../ui/SearchableSelect';
import { rendimientoService, type CatalogoRendimiento, type FilaRendimiento, type FuenteRendimiento,
  type PrevisualizacionRendimiento, type RegistroRendimiento, type SeleccionRendimiento, type TipoCuestionario } from '../services/rendimiento.service';

const control = 'w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary';
const columnasWellness = [['calidad_sueno', 'Sueno'], ['estres', 'Estres'], ['fatiga', 'Fatiga'], ['dolor_muscular', 'Dolor muscular'], ['estado_animo', 'Animo']];
const columnasEsfuerzo = [['rpe_fisico', 'RPE fisico'], ['rpe_tecnico_tactico', 'RPE tecnico-tactico']];
type Eleccion = SeleccionRendimiento & { incluir: boolean };
const emptyCatalogo: CatalogoRendimiento = { jugadores: [], equipos: [], pertenencias: [] };
const mensajeError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo conectar con el servidor.';

function pertenece(catalogo: CatalogoRendimiento, seleccion: SeleccionRendimiento) {
  return /^\d{4}-\d{2}-\d{2}$/.test(seleccion.fecha_registro) && catalogo.pertenencias.some(pertenencia =>
    pertenencia.id_jugador === seleccion.id_jugador && pertenencia.id_equipo === seleccion.id_equipo
    && pertenencia.fecha_inicio.slice(0, 10) <= seleccion.fecha_registro
    && (!pertenencia.fecha_fin || pertenencia.fecha_fin.slice(0, 10) >= seleccion.fecha_registro));
}

export default function RendimientoPage({ tipo }: { tipo: TipoCuestionario }) {
  const [catalogo, setCatalogo] = useState<CatalogoRendimiento>(emptyCatalogo);
  const [filtros, setFiltros] = useState({ equipo: '', jugador: '', fecha: '', pagina: 0 });
  const [historial, setHistorial] = useState<{ registros: RegistroRendimiento[]; total: number }>({ registros: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [resultado, setResultado] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [zona, setZona] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid');
  const [fuente, setFuente] = useState<FuenteRendimiento | null>(null);
  const [preview, setPreview] = useState<PrevisualizacionRendimiento | null>(null);
  const [elecciones, setElecciones] = useState<Eleccion[]>([]);
  const [reload, setReload] = useState(0);
  const columnas = tipo === 'WELLNESS' ? columnasWellness : columnasEsfuerzo;

  useEffect(() => {
    let active = true;
    rendimientoService.catalogo().then(data => { if (active) setCatalogo(data); })
      .catch(cause => { if (active) setError(mensajeError(cause)); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setHistoryError('');
    rendimientoService.consultar(tipo, filtros).then(data => { if (active) setHistorial(data); })
      .catch(cause => { if (active) setHistoryError(mensajeError(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [tipo, filtros, reload]);

  function invalidar() {
    setPreview(null);
    setFuente(null);
    setElecciones([]);
    setResultado('');
    setError('');
  }

  function valida(fila: FilaRendimiento, eleccion: Eleccion) {
    return !fila.errores.length && !fila.duplicada && pertenece(preview ?? catalogo, eleccion);
  }

  async function previsualizar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!archivo || busy) return;
    setBusy(true);
    invalidar();
    try {
      if (archivo.size > 50000) throw new Error('El CSV supera los 50 KB. Divide el archivo.');
      const datos = { tipo, csv: await archivo.text(), zona_horaria: zona };
      const data = await rendimientoService.previsualizar(datos);
      setFuente(datos);
      setPreview(data);
      setCatalogo(data);
      setElecciones(data.filas.map(fila => ({ numero_fila: fila.numero_fila, id_jugador: fila.id_jugador ?? 0,
        id_equipo: fila.id_equipo ?? 0, fecha_registro: fila.fecha_registro ?? '', incluir: false })));
    } catch (cause) { setError(mensajeError(cause)); }
    finally { setBusy(false); }
  }

  function actualizar(index: number, cambio: Partial<Eleccion>) {
    setElecciones(current => current.map((eleccion, position) => {
      if (position !== index) return eleccion;
      const siguiente = { ...eleccion, ...cambio };
      return { ...siguiente, incluir: Boolean(preview && valida(preview.filas[index], siguiente) && siguiente.incluir) };
    }));
  }

  function obtenerMensajeValidacion(fila: FilaRendimiento, eleccion: Eleccion): { mensaje: string; tipo: 'error' | 'warning' | 'success' } {
    if (fila.errores.length) {
      return { mensaje: fila.errores.join(' | '), tipo: 'error' };
    }
    if (fila.duplicada) {
      return { mensaje: 'Duplicada (omitida)', tipo: 'warning' };
    }
    if (!eleccion.id_jugador || !eleccion.id_equipo) {
      return { mensaje: 'Falta jugador o equipo', tipo: 'warning' };
    }
    if (!pertenece(preview ?? catalogo, eleccion)) {
      return { mensaje: 'Sin pertenencia en esta fecha', tipo: 'error' };
    }
    return { mensaje: 'Listo para importar', tipo: 'success' };
  }

  const seleccionadas = elecciones.filter((eleccion, index) => eleccion.incluir && preview && valida(preview.filas[index], eleccion));
  const validas = elecciones.filter((eleccion, index) => preview && valida(preview.filas[index], eleccion));

  async function confirmar() {
    if (!fuente || !seleccionadas.length || busy) return;
    setBusy(true);
    setError('');
    setResultado('');
    try {
      const filas = seleccionadas.map(({ numero_fila, id_jugador, id_equipo, fecha_registro }) => ({ numero_fila, id_jugador, id_equipo, fecha_registro }));
      const result = await rendimientoService.importar({ ...fuente, filas });
      setResultado(`${result.importados} respuestas importadas. ${result.duplicados} duplicadas omitidas.`);
      setPreview(null);
      setFuente(null);
      setElecciones([]);
      setReload(value => value + 1);
    } catch (cause) { setError(mensajeError(cause)); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header><h1 className="text-2xl font-semibold text-gray-950">Rendimiento</h1></header>
      <nav aria-label="Cuestionarios" className="flex gap-6 border-b border-gray-200">
        {([['WELLNESS', 'Wellness', 'wellness'], ['ESFUERZO', 'Esfuerzo', 'esfuerzo']] as const).map(([value, label, path]) => (
          <Link key={value} to={`/rendimiento/${path}`} aria-current={tipo === value ? 'page' : undefined}
            className={`border-b-2 pb-3 text-sm font-semibold ${tipo === value ? 'border-brand-dark text-brand-dark' : 'border-transparent text-gray-500'}`}>{label}</Link>
        ))}
      </nav>

      <section aria-labelledby="importar-heading" className="space-y-4 border-b border-gray-200 pb-6">
        <h2 id="importar-heading" className="text-lg font-semibold">Importar {tipo === 'WELLNESS' ? 'wellness' : 'esfuerzo'}</h2>
        <form onSubmit={previsualizar} className="flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1 basis-64 space-y-1">
            <label htmlFor="archivo-csv" className="block text-sm font-medium">Archivo CSV</label>
            <input id="archivo-csv" type="file" accept=".csv,text/csv" required disabled={busy} className={`${control} file:mr-3 file:border-0 file:bg-gray-100 file:px-2 file:py-1`}
              onChange={event => { setArchivo(event.target.files?.[0] ?? null); invalidar(); }} />
          </div>
          <div className="w-full space-y-1 sm:w-64">
            <label htmlFor="zona-horaria" className="block text-sm font-medium">Zona horaria del formulario</label>
            <input id="zona-horaria" className={control} list="zonas-horarias" value={zona} required disabled={busy}
              onChange={event => { setZona(event.target.value); invalidar(); }} />
            <datalist id="zonas-horarias"><option value="Europe/Madrid" /><option value="Atlantic/Canary" /><option value="UTC" /></datalist>
          </div>
          <Button type="submit" disabled={busy || !archivo} className="gap-2 disabled:opacity-50"><Upload size={16} aria-hidden="true" />Previsualizar</Button>
        </form>
        {error && <p role="alert" className="rounded-lg bg-alert-danger px-4 py-3 text-sm text-red-800">{error}</p>}
        {resultado && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{resultado}</p>}
        {busy && <p role="status" className="text-sm text-gray-600">Procesando...</p>}

        {preview && <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold">Respuestas ({preview.filas.length})</h3>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy || !validas.length}
              checked={validas.length > 0 && seleccionadas.length === validas.length}
              onChange={event => setElecciones(current => current.map((eleccion, index) => ({ ...eleccion, incluir: event.target.checked && valida(preview.filas[index], eleccion) })))} />Seleccionar validas</label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="border-b border-gray-200 text-xs text-gray-500"><tr>
                {['Importar', 'Jugador', 'Equipo', 'Dia evaluado', ...columnas.map(([, label]) => label), ...(tipo === 'WELLNESS' ? ['Sintomas'] : []), 'Estado'].map(label => <th key={label} className="p-2">{label}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-gray-100">{preview.filas.map((fila, index) => {
                const eleccion = elecciones[index];
                if (!eleccion) return null;
                const apta = valida(fila, eleccion);
                const validacion = obtenerMensajeValidacion(fila, eleccion);
                const colorEstado = validacion.tipo === 'success' ? 'text-emerald-800' : validacion.tipo === 'warning' ? 'text-amber-800' : 'text-red-800';
                const bgEstado = validacion.tipo === 'success' ? 'bg-emerald-50' : validacion.tipo === 'warning' ? 'bg-amber-50' : 'bg-red-50';
                return <tr key={fila.numero_fila} className={`align-top ${bgEstado}`}>
                  <td className="p-2"><input type="checkbox" aria-label={`Importar fila ${fila.numero_fila}`} checked={eleccion.incluir && apta} disabled={busy || !apta}
                    onChange={event => actualizar(index, { incluir: event.target.checked })} /><span className="ml-2 text-gray-500">{fila.numero_fila}</span></td>
                  <td className="min-w-56 p-2"><p className="mb-1 break-words text-xs text-gray-600">{fila.nombre}</p>
                    <SearchableSelect
                      aria_label={`Jugador fila ${fila.numero_fila}`}
                      options={catalogo.jugadores.map(j => ({
                        value: j.id_jugador,
                        label: `${j.nombre} ${j.apellidos}`,
                        hint: `#${j.id_jugador}`
                      }))}
                      value={eleccion.id_jugador || ''}
                      onChange={v => actualizar(index, { id_jugador: v ? Number(v) : 0 })}
                      placeholder="Buscar jugador..."
                      disabled={busy}
                    /></td>
                  <td className="min-w-48 p-2"><p className="mb-1 break-words text-xs text-gray-600">{fila.equipo}</p>
                    <SearchableSelect
                      aria_label={`Equipo fila ${fila.numero_fila}`}
                      options={catalogo.equipos.map(e => ({
                        value: e.id_equipo,
                        label: `${e.nombre}`,
                        hint: e.temporada.nombre
                      }))}
                      value={eleccion.id_equipo || ''}
                      onChange={v => actualizar(index, { id_equipo: v ? Number(v) : 0 })}
                      placeholder="Buscar equipo..."
                      disabled={busy}
                    /></td>
                  <td className="p-2"><input type="date" className={`${control} min-w-36`} aria-label={`Dia evaluado fila ${fila.numero_fila}`} value={eleccion.fecha_registro} disabled={busy}
                    onChange={event => actualizar(index, { fecha_registro: event.target.value })} /></td>
                  {columnas.map(([campo]) => <td key={campo} className="p-2 tabular-nums">{String(fila.valores?.[campo] ?? '-')}</td>)}
                  {tipo === 'WELLNESS' && <td className="min-w-36 max-w-64 break-words p-2">{fila.valores ? fila.valores.tiene_sintomas ? `Si: ${fila.valores.detalle_sintomas}` : 'No' : '-'}</td>}
                  <td className={`min-w-48 p-2 text-xs flex items-start gap-1 ${colorEstado}`}>
                    {validacion.tipo !== 'success' && <AlertCircle size={14} className="mt-0.5 flex-shrink-0" aria-hidden="true" />}
                    <div>{validacion.mensaje}</div>
                  </td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <Button disabled={busy || !seleccionadas.length} onClick={() => void confirmar()} className="gap-2 disabled:opacity-50"><Check size={16} aria-hidden="true" />Confirmar importacion ({seleccionadas.length})</Button>
        </>}
      </section>

      <section aria-labelledby="historial-heading" className="space-y-4">
        <h2 id="historial-heading" className="text-lg font-semibold">Historial</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1"><label htmlFor="filtro-equipo" className="block text-sm font-medium">Equipo</label>
            <SearchableSelect 
              aria_label="Filtrar por equipo"
              options={[
                { value: '', label: 'Todos los equipos' },
                ...catalogo.equipos.map(e => ({
                  value: e.id_equipo,
                  label: `${e.nombre}`,
                  hint: e.temporada.nombre
                }))
              ]}
              value={filtros.equipo}
              onChange={v => setFiltros(current => ({ ...current, equipo: String(v), pagina: 0 }))}
              placeholder="Buscar equipo..."
            /></div>
          <div className="space-y-1"><label htmlFor="filtro-jugador" className="block text-sm font-medium">Jugador</label>
            <SearchableSelect
              aria_label="Filtrar por jugador"
              options={[
                { value: '', label: 'Todos los jugadores' },
                ...catalogo.jugadores.map(j => ({
                  value: j.id_jugador,
                  label: `${j.nombre} ${j.apellidos}`,
                  hint: `#${j.id_jugador}`
                }))
              ]}
              value={filtros.jugador}
              onChange={v => setFiltros(current => ({ ...current, jugador: String(v), pagina: 0 }))}
              placeholder="Buscar jugador..."
            /></div>
          <div className="space-y-1"><label htmlFor="filtro-fecha" className="block text-sm font-medium">Dia evaluado</label>
            <input id="filtro-fecha" type="date" className={control} value={filtros.fecha} onChange={event => setFiltros(current => ({ ...current, fecha: event.target.value, pagina: 0 }))} /></div>
        </div>
        {historyError ? <p role="alert" className="text-sm text-red-800">{historyError}</p> : loading ? <p role="status">Cargando historial...</p> : !historial.registros.length ? <p className="text-sm text-gray-600">No hay respuestas para estos filtros.</p> : <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm"><thead className="border-b border-gray-200 text-xs text-gray-500"><tr>
            {['Dia evaluado', 'Jugador', 'Equipo', ...columnas.map(([, label]) => label), ...(tipo === 'WELLNESS' ? ['Sintomas'] : []), 'Envio'].map(label => <th key={label} className="p-2">{label}</th>)}
          </tr></thead><tbody className="divide-y divide-gray-100">{historial.registros.map(registro => <tr key={registro.id} className="align-top">
            <td className="whitespace-nowrap p-2">{registro.fecha_registro.slice(0, 10)}</td>
            <td className="p-2"><Link className="font-medium text-brand-dark underline" to={`/jugadores/${registro.jugador.id_jugador}`}>{registro.jugador.nombre} {registro.jugador.apellidos}</Link></td>
            <td className="p-2">{registro.equipo.nombre}<span className="block text-xs text-gray-500">{registro.equipo.temporada.nombre}</span></td>
            {columnas.map(([campo]) => <td key={campo} className="p-2 tabular-nums">{String(registro[campo] ?? '-')}</td>)}
            {tipo === 'WELLNESS' && <td className="min-w-36 max-w-64 break-words p-2">{registro.tiene_sintomas ? `Si: ${registro.detalle_sintomas ?? ''}` : 'No'}</td>}
            <td className="p-2 text-xs text-gray-500">{new Date(registro.fecha_respuesta).toLocaleString('es-ES', { timeZone: registro.zona_horaria })}<span className="block">{registro.zona_horaria}</span></td>
          </tr>)}</tbody></table>
        </div>}
        <div className="flex items-center justify-between gap-3 text-sm text-gray-600"><span>{historial.total} respuestas</span>
          <div className="flex items-center gap-3"><Button color="light" title="Pagina anterior" aria-label="Pagina anterior" disabled={loading || filtros.pagina === 0}
            onClick={() => setFiltros(current => ({ ...current, pagina: current.pagina - 1 }))}><ChevronLeft size={16} /></Button>
            <span>{filtros.pagina + 1} / {Math.max(1, Math.ceil(historial.total / 50))}</span>
            <Button color="light" title="Pagina siguiente" aria-label="Pagina siguiente" disabled={loading || (filtros.pagina + 1) * 50 >= historial.total}
              onClick={() => setFiltros(current => ({ ...current, pagina: current.pagina + 1 }))}><ChevronRight size={16} /></Button></div>
        </div>
      </section>
    </div>
  );
}
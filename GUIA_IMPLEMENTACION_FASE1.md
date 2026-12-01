# 🛠️ Guía de Implementación: Mejoras de Importación (Fase 1)

**Documento complementario a:** `REVISION_IMPORTACION_EXCEL.md`

---

## Sprint 1.1: Auto-mapeo Inteligente

### Cambio 1: Firma de `leerCuestionario()`

**Archivo:** `backend/src/rendimiento/cuestionario-csv.ts`

```typescript
// ANTES:
export function leerCuestionario(csv: string, tipo: TipoCuestionario, zona: string): FilaCsv[] {
  // ...
}

// DESPUÉS:
export type CatalogoParaMapeo = {
  jugadores: { id_jugador: number; nombre: string; apellidos: string }[];
  equipos: { id_equipo: number; nombre: string }[];
};

export function leerCuestionario(
  csv: string,
  tipo: TipoCuestionario,
  zona: string,
  catalogo?: CatalogoParaMapeo
): FilaCsv[] {
  // ... mismo parsing ...
  
  // Dentro del mapeo de filas, después de parsear los valores:
  if (catalogo) {
    // Auto-mapeo de jugador
    const jugadoresCoincidencia = catalogo.jugadores.filter(j =>
      normalizar(`${j.nombre} ${j.apellidos}`) === normalizar(fila.nombre)
    );
    if (jugadoresCoincidencia.length === 1) {
      fila.id_jugador = jugadoresCoincidencia[0].id_jugador;
    }
    
    // Auto-mapeo de equipo
    const equiposCoincidencia = catalogo.equipos.filter(e =>
      normalizar(e.nombre) === normalizar(fila.equipo)
    );
    if (equiposCoincidencia.length === 1) {
      fila.id_equipo = equiposCoincidencia[0].id_equipo;
    }
  }
  
  return fila;
}
```

### Cambio 2: Actualizar tipo `FilaCsv`

```typescript
// ANTES:
export type FilaCsv = {
  numero_fila: number;
  nombre: string;
  equipo: string;
  fecha_respuesta: string | null;
  fecha_registro: string | null;
  clave_origen: string | null;
  valores: ValoresWellness | ValoresEsfuerzo | null;
  errores: string[];
};

// DESPUÉS:
export type FilaCsv = {
  numero_fila: number;
  nombre: string;
  equipo: string;
  fecha_respuesta: string | null;
  fecha_registro: string | null;
  clave_origen: string | null;
  valores: ValoresWellness | ValoresEsfuerzo | null;
  errores: string[];
  id_jugador?: number;        // ← NUEVO (pre-mapeado)
  id_equipo?: number;         // ← NUEVO (pre-mapeado)
};
```

### Cambio 3: Actualizar `previsualizar()` en servicio

```typescript
// ANTES:
async previsualizar(data: PrevisualizarRendimientoDto) {
  const filas = leerCuestionario(data.csv, data.tipo, data.zona_horaria);
  const catalogo = await this.catalogo();
  // ... resto de lógica ...
}

// DESPUÉS:
async previsualizar(data: PrevisualizarRendimientoDto) {
  const catalogo = await this.catalogo();
  
  // ← Pasar catalogo a leerCuestionario para pre-mapeo
  const filas = leerCuestionario(
    data.csv,
    data.tipo,
    data.zona_horaria,
    catalogo
  );
  
  const claves = filas.flatMap(fila => fila.clave_origen ? [fila.clave_origen] : []);
  const where = { clave_origen: { in: claves } };
  
  // ... resto igual ...
}
```

### Tests para Sprint 1.1

**Archivo:** `backend/src/rendimiento/cuestionario-csv.spec.ts`

Agregar después de los tests existentes:

```typescript
describe('Auto-mapeo inteligente', () => {
  const catalogo = {
    jugadores: [
      { id_jugador: 1, nombre: 'Ana', apellidos: 'Garcia' },
      { id_jugador: 2, nombre: 'Juan', apellidos: 'López' }
    ],
    equipos: [
      { id_equipo: 101, nombre: 'Equipo A' },
      { id_equipo: 102, nombre: 'Equipo B' }
    ]
  };
  
  it('auto-mapea jugador único', () => {
    const csv = `${cabeceraWellness}\n20/10/2026 12:19:09,Ana Garcia,Equipo A,1,1,4,3,6,No,`;
    const [fila] = leerCuestionario(csv, 'WELLNESS', 'Europe/Madrid', catalogo);
    expect(fila.id_jugador).toBe(1);
  });
  
  it('no auto-mapea si hay múltiples coincidencias', () => {
    const catalogoAmbiguo = {
      ...catalogo,
      jugadores: [
        { id_jugador: 1, nombre: 'Ana', apellidos: 'Garcia' },
        { id_jugador: 3, nombre: 'Ana', apellidos: 'Garcia' }
      ]
    };
    const csv = `${cabeceraWellness}\n20/10/2026 12:19:09,Ana Garcia,Equipo A,1,1,4,3,6,No,`;
    const [fila] = leerCuestionario(csv, 'WELLNESS', 'Europe/Madrid', catalogoAmbiguo);
    expect(fila.id_jugador).toBeUndefined();
  });
  
  it('no auto-mapea si no hay coincidencias', () => {
    const csv = `${cabeceraWellness}\n20/10/2026 12:19:09,Carlos Unknown,Equipo A,1,1,4,3,6,No,`;
    const [fila] = leerCuestionario(csv, 'WELLNESS', 'Europe/Madrid', catalogo);
    expect(fila.id_jugador).toBeUndefined();
  });
  
  it('auto-mapea equipo único', () => {
    const csv = `${cabeceraWellness}\n20/10/2026 12:19:09,Ana Garcia,Equipo A,1,1,4,3,6,No,`;
    const [fila] = leerCuestionario(csv, 'WELLNESS', 'Europe/Madrid', catalogo);
    expect(fila.id_equipo).toBe(101);
  });
});
```

---

## Sprint 1.2: Validación en Tiempo Real

### Cambio 1: Actualizar tipo `Eleccion`

**Archivo:** `frontend/src/components/rendimiento/RendimientoPage.tsx`

```typescript
// ANTES:
type Eleccion = SeleccionRendimiento & { incluir: boolean };

// DESPUÉS:
type Eleccion = SeleccionRendimiento & {
  incluir: boolean;
  validStatus?: 'valid' | 'invalid' | 'pending';  // ← NUEVO
};
```

### Cambio 2: Mejorar función `actualizar()`

```typescript
// ANTES:
function actualizar(index: number, cambio: Partial<Eleccion>) {
  setElecciones(current => current.map((eleccion, position) => {
    if (position !== index) return eleccion;
    const siguiente = { ...eleccion, ...cambio };
    return { ...siguiente, incluir: Boolean(preview && valida(preview.filas[index], siguiente) && siguiente.incluir) };
  }));
}

// DESPUÉS:
function actualizar(index: number, cambio: Partial<Eleccion>) {
  setElecciones(current => current.map((eleccion, position) => {
    if (position !== index) return eleccion;
    
    const siguiente = { ...eleccion, ...cambio };
    const apta = preview && valida(preview.filas[index], siguiente);
    
    // ← Agregar validStatus
    return {
      ...siguiente,
      incluir: Boolean(apta && siguiente.incluir),
      validStatus: apta ? 'valid' : 'invalid'
    };
  }));
}
```

### Cambio 3: Agregar indicador visual en tabla

En la sección de rendering de la tabla:

```typescript
// Dentro del <tr> de cada fila:
<td className="p-2 text-center w-8">
  {eleccion.validStatus === 'valid' && (
    <span 
      title={`Pertenencia válida de ${preview?.pertenencias.find(p => 
        p.id_jugador === eleccion.id_jugador && p.id_equipo === eleccion.id_equipo
      )?.fecha_inicio.split('T')[0]} 
      a ${
        preview?.pertenencias.find(p => 
          p.id_jugador === eleccion.id_jugador && p.id_equipo === eleccion.id_equipo
        )?.fecha_fin?.split('T')[0] || 'presente'
      }`}
      className="text-emerald-600 text-lg"
    >
      ✅
    </span>
  )}
  {eleccion.validStatus === 'invalid' && (
    <span 
      title="Sin pertenencia en esta fecha"
      className="text-red-600 text-lg"
    >
      🚫
    </span>
  )}
</td>
```

---

## Sprint 1.3: Searchable Selects

### Cambio 1: Crear componente `SearchableSelect`

**Archivo:** `frontend/src/components/ui/SearchableSelect.tsx` (NUEVO)

```typescript
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export type SelectOption = { value: number; label: string };

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Buscar...',
  disabled = false,
  className = ''
}: {
  options: SelectOption[];
  value: number | null;
  onChange: (value: number) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = options.filter(opt =>
    opt.label.toLowerCase().includes(query.toLowerCase())
  );

  const selectedLabel = options.find(opt => opt.value === value)?.label || '';

  // Cerrar dropdown al hacer click fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus en input cuando se abre
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  function handleSelect(optionValue: number) {
    onChange(optionValue);
    setQuery('');
    setIsOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      setIsOpen(false);
    }
    if (e.key === 'Enter' && filtered.length > 0) {
      handleSelect(filtered[0].value);
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={isOpen ? query : selectedLabel}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary disabled:bg-gray-100 disabled:cursor-not-allowed pr-8"
        />
        <ChevronDown
          size={16}
          className={`absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </div>

      {isOpen && filtered.length > 0 && (
        <ul className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto border border-gray-300 rounded-lg bg-white shadow-lg z-50">
          {filtered.map(option => (
            <li key={option.value}>
              <button
                type="button"
                onClick={() => handleSelect(option.value)}
                className={`w-full text-left px-3 py-2 hover:bg-gray-100 disabled:opacity-50 ${
                  value === option.value ? 'bg-blue-50 text-blue-700 font-medium' : ''
                }`}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      {isOpen && filtered.length === 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 border border-gray-300 rounded-lg bg-white p-3 text-sm text-gray-500 shadow-lg z-50">
          No hay resultados
        </div>
      )}
    </div>
  );
}
```

### Cambio 2: Usar `SearchableSelect` en tabla

**Archivo:** `frontend/src/components/rendimiento/RendimientoPage.tsx`

```typescript
// Importar el nuevo componente
import { SearchableSelect } from '../ui/SearchableSelect';

// En la sección de renderizado de tabla, reemplazar:

// ANTES:
<td className="min-w-56 p-2">
  <p className="mb-1 break-words text-xs text-gray-600">{fila.nombre}</p>
  <select aria-label={`Jugador fila ${fila.numero_fila}`} className={control} value={eleccion.id_jugador || ''} disabled={busy}
    onChange={event => actualizar(index, { id_jugador: Number(event.target.value) })}>
    <option value="">Seleccionar jugador</option>
    {catalogo.jugadores.map(jugador => <option key={jugador.id_jugador} value={jugador.id_jugador}>{jugador.nombre} {jugador.apellidos} (#{jugador.id_jugador})</option>)}
  </select>
</td>

// DESPUÉS:
<td className="min-w-56 p-2">
  <p className="mb-1 break-words text-xs text-gray-600">{fila.nombre}</p>
  <SearchableSelect
    options={catalogo.jugadores.map(j => ({
      value: j.id_jugador,
      label: `${j.nombre} ${j.apellidos} (#${j.id_jugador})`
    }))}
    value={eleccion.id_jugador || null}
    onChange={id => actualizar(index, { id_jugador: id })}
    placeholder="Buscar jugador..."
    disabled={busy}
  />
</td>

// IGUAL PARA EQUIPO:
<td className="min-w-48 p-2">
  <p className="mb-1 break-words text-xs text-gray-600">{fila.equipo}</p>
  <SearchableSelect
    options={catalogo.equipos.map(e => ({
      value: e.id_equipo,
      label: `${e.nombre} · ${e.temporada.nombre} (#${e.id_equipo})`
    }))}
    value={eleccion.id_equipo || null}
    onChange={id => actualizar(index, { id_equipo: id })}
    placeholder="Buscar equipo..."
    disabled={busy}
  />
</td>
```

---

## Checklist de Validación

Después de cada Sprint:

### Sprint 1.1
- [ ] `npm run test` → 17+ tests (13 existentes + 4 nuevos)
- [ ] `npm run build` → 0 errores TypeScript
- [ ] `npm run lint` → 0 warnings
- [ ] Previsualizar con CSV test → Pre-mapeo visible

### Sprint 1.2
- [ ] Tabla renderiza con validStatus
- [ ] Cambiar jugador/equipo/fecha → icono ✅/🚫 aparece
- [ ] Tooltip muestra rango de pertenencia
- [ ] Checkbox deshabilitado si no es válido

### Sprint 1.3
- [ ] Input aparece en lugar de select
- [ ] Tipear "Ana" → filtra a 1 jugador
- [ ] Enter/click → selecciona
- [ ] Escape → cierra dropdown
- [ ] `npm run build` → 0 errores

---

## Notas Importantes

### A) Preservar Compatibilidad

Los cambios de Fase 1 son **100% backward-compatible**:
- `catalogo` parámetro es opcional en `leerCuestionario()`
- Código existente sigue funcionando sin cambios
- Tests existentes no necesitan modificación

### B) No Hay Breaking Changes

- API endpoints NO cambian
- DTOs NO cambian
- Base de datos NO cambia
- Frontend sigue siendo funcional si no actualizas componentes

### C) Rollback Fácil

Si algo falla:
1. `git reset --hard <commit-anterior>`
2. No hay migrations DB
3. Frontend vuelve a funcionar

---

## Troubleshooting

### "Tests fallan después de agregar pre-mapeo"
→ Los tests de previsualizar pueden fallar porque ahora `FilaCsv` tiene `id_jugador`/`id_equipo`
→ Solución: Actualizar mocks en tests para incluir campos opcionales

### "SearchableSelect muy lento con 1000+ items"
→ Agregar virtualización interna O filtro más agresivo
→ Por ahora, si <500 items, está bien

### "Validación dice 'inválido' pero debería ser válido"
→ Revisar función `pertenece()` en RendimientoPage
→ Asegurar que fecha_registro está en formato YYYY-MM-DD
→ Verificar que pertenencias tiene fecha_inicio <= fecha_registro

---

## Tiempo Estimado (Revisado)

- Sprint 1.1: 1-2 hrs (backend + tests)
- Sprint 1.2: 1-1.5 hrs (frontend UX)
- Sprint 1.3: 1-1.5 hrs (componente nuevo + integración)

**Total:** 3.5-5 hrs de desarrollo

---

¿Listo para empezar? 🚀

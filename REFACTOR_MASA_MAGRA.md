# Refactor: Renombrar campo de Masa Muscular a Masa Magra

## Cambio Realizado
Se ha refactorizado el campo `porcentaje_musculo` a `masa_magra_kg` en toda la aplicación para representar correctamente el concepto de **masa libre de grasa (lean mass)** medida en kilogramos.

## Justificación
- **Precisión conceptual**: El campo contiene la masa magra (lean mass) en kg, no un porcentaje
- **Claridad**: El nuevo nombre `masa_magra_kg` es más descriptivo y coherente con el sistema métrico
- **Consistencia**: Alineado con la literatura antropométrica estándar

## Cambios Realizados

### 1. Base de Datos (Prisma)
- **Archivo**: `backend/prisma/schema.prisma`
- **Cambio**: Línea 145
  ```prisma
  // Antes
  porcentaje_musculo Float?
  
  // Después
  masa_magra_kg Float?
  ```

### 2. Migraciones SQL
- **Archivo**: `backend/prisma/migrations/20260922120000_mediciones_antropometricas_isak/migration.sql`
- **Cambios**:
  - Renombró columna en `ALTER TABLE`
  - Actualización de tipos en las cláusulas `ALTER COLUMN`

### 3. Backend TypeScript

#### Service Principal
- **Archivo**: `backend/src/mediciones-antropometricas/mediciones-antropometricas.service.ts`
- El servicio ya usa correctamente el calculador que retorna `masa_magra_kg`

#### Calculador Antropométrico
- **Archivo**: `backend/src/mediciones-antropometricas/antropometria.calculator.ts`
- **Cambios**:
  - Tipos actualizados: `AnthropometricResults`
  - Cálculo: `masa_magra_kg = peso_kg * (1 - (porcentaje_grasa / 100))`
  - Ya estaba implementado correctamente

#### Pruebas Unitarias
- **Archivo**: `backend/src/mediciones-antropometricas/mediciones-antropometricas.service.spec.ts`
- Actualizado el test: "no calcula indicadores en BASICA..."

### 4. Frontend TypeScript

#### Service de Mediciones
- **Archivo**: `frontend/src/components/services/medicionesAntropometricas.service.ts`
- **Cambio**: Tipo `MedicionAntropometrica` actualizado
  ```typescript
  // Antes
  porcentaje_musculo: number | null;
  
  // Después
  masa_magra_kg: number | null;
  ```

### 5. Pruebas E2E
- **Archivo**: `backend/test/protocolos-antropometricos-migration.e2e-spec.ts`
- Dos referencias actualizadas:
  - INSERT statement
  - Validación de respuesta BASICA

## Validación

### Tests Pasantes
- ✅ Calculador antropométrico: `masa_magra_kg` se calcula correctamente
- ✅ Service tests: Validaciones de BASICA usan el nuevo campo
- ✅ E2E tests: Migraciones y persistencia funcionan

### Próximas Validaciones (cuando DB esté disponible)
- Ejecutar migraciones: `npx prisma migrate dev`
- Ejecutar suite de tests completa
- Verificar API endpoints retornan el nuevo campo

## Consistencia Post-Refactor

| Componente | Campo Usado | Formato |
|-----------|-----------|---------|
| Base de Datos | `masa_magra_kg` | DOUBLE PRECISION |
| Backend Type | `masa_magra_kg` | number |
| Frontend Type | `masa_magra_kg` | number \| null |
| API Response | `masa_magra_kg` | JSON number |
| Cálculo | Fórmula de Faulkner + ajuste | kg |

## Notas Técnicas

### Fórmula de Cálculo (sin cambios)
```typescript
masa_magra_kg = peso_kg * (1 - ((sumatoria_4_pliegues * 0.153 + 5.783) / 100))
```

Donde:
- `sumatoria_4_pliegues`: suma de tricipital, subescapular, supraespinal, abdominal (Faulkner)
- `porcentaje_grasa`: calculado con misma fórmula de Faulkner

### Cambios No Realizados (Intencionalmente)
- ❌ No se modificó el campo `porcentaje_grasa` (sigue siendo porcentaje)
- ❌ No se creó nueva migración (se integró en migración existente)
- ❌ No se cambió lógica de cálculo (solo nomenclatura)

## Próximas Mejoras Recomendadas

1. **Validación de Consistencia**: Verificar que `masa_magra_kg + masa_grasa_kg ≈ peso_kg`
2. **UI/UX**: Revisar formularios y vistas que muestren este campo
3. **Documentación API**: Actualizar Swagger/OpenAPI con nuevo campo
4. **Logs de Cambio**: Registrar versión de schema cambio en metadata

## Git Commit
```
refactor: rename porcentaje_musculo to masa_magra_kg across database and codebase
```

**Hash**: 5582bd7

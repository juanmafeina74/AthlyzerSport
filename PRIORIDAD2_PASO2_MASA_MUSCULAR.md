# 📊 PRIORIDAD 2 - PASO 2: Validaciones de Masa Muscular

**Fecha:** 2026-11-26  
**Estado:** 🔍 Análisis Inicial  
**Duración Estimada:** 2-4 horas  

---

## 📋 Objetivo

Validar la fórmula de cálculo de masa muscular existente en el backend y confirmar si necesita implementación o si ya está completa. El objetivo es asegurar que:

1. ✅ Existe una fórmula validada con el equipo deportivo
2. ✅ El backend implementa correctamente el cálculo
3. ✅ Los datos de entrada están disponibles
4. ✅ Los tests validan el cálculo

---

## 🔎 Análisis Requerido

### 1. Revisar Estructura de Datos

Necesitamos verificar:
- [ ] Tabla `medicion_antropometrica` - ¿qué campos tenemos?
- [ ] Relación con `jugador` - ¿cómo se vinculan?
- [ ] Campos disponibles - ¿masa total, masa grasa, masa ósea?
- [ ] Valores de entrada para fórmula de masa muscular

### 2. Buscar Fórmula Existente

En el código:
- [ ] ¿Existe ya cálculo de masa muscular en servicio?
- [ ] ¿Qué fórmula se usa? (Ej: Brozek, Siri, impedancia bioeléctrica)
- [ ] ¿Está documentada en el código o en especificación?
- [ ] ¿Hay métodos parciales que necesitan completar?

### 3. Validar con Equipo Deportivo

Confirmar:
- [ ] Fórmula correcta vs. estándar deportivo
- [ ] Parámetros requeridos disponibles
- [ ] Rango de valores válidos
- [ ] Interpretación de resultados

---

## 📂 Archivos a Revisar

```
backend/src/
├── mediciones-antropometricas/
│   ├── mediciones-antropometricas.service.ts
│   ├── mediciones-antropometricas.controller.ts
│   ├── mediciones-antropometricas.service.spec.ts
│   └── dto/
│       ├── create-medicion-antropometrica.dto.ts
│       ├── update-medicion-antropometrica.dto.ts
│       └── other...
├── jugadores/
│   └── jugadores.service.ts (relaciones con mediciones)
└── [otros módulos relevantes]

backend/prisma/
└── schema.prisma (modelo medicion_antropometrica)
```

---

## 🎯 Checklist de Validación

Una vez completado el análisis:

### Si la fórmula YA ESTÁ implementada:
- [ ] Función de cálculo en servicio
- [ ] Tests unitarios del cálculo
- [ ] Validaciones de rango de entrada
- [ ] Documentación de la fórmula
- [ ] Endpoints exponen el valor calculado

### Si la fórmula NECESITA implementación:
- [ ] Definir fórmula con equipo
- [ ] Implementar método en servicio
- [ ] Validar entrada de datos
- [ ] Crear tests unitarios
- [ ] Exponer en API
- [ ] Documentar parámetros

### Si hay DATOS FALTANTES:
- [ ] Identificar qué campos faltan
- [ ] Decisión: ¿agregar campos a medición? ¿o calcular de otra forma?
- [ ] Crear migración si es necesario
- [ ] Validar con backend existente

---

## 💡 Posibles Escenarios

### Escenario A: Fórmula Completa ✅
```typescript
// En servicio existe:
calcularMasaMuscular(imc: number, grasa: number): number {
  return imc * (1 - grasa/100)
}

// Acción: Solo validar tests y documentación
```

### Escenario B: Fórmula Parcial ⚠️
```typescript
// Existe el método pero:
// - Le faltan validaciones
// - No tiene tests
// - No está expuesto en API
// - Parámetros incompletos

// Acción: Completar implementación + tests
```

### Escenario C: Fórmula Faltante ❌
```typescript
// No existe método de cálculo

// Acción: Implementar desde cero
// 1. Definir fórmula con equipo
// 2. Crear método en servicio
// 3. Agregar tests
// 4. Exponer en endpoint (GET /api/jugadores/:id/masa-muscular)
```

---

## 📊 Próximos Pasos Tras Análisis

### Paso 1: Revisar Código Existente
```bash
cd backend
grep -r "masa.*muscular" src/
grep -r "masa_muscular" src/
grep -r "grasa" src/
```

### Paso 2: Revisar Schema Prisma
```bash
grep -A 20 "model medicion_antropometrica" prisma/schema.prisma
```

### Paso 3: Revisar Tests
```bash
npm run test mediciones 2>&1
npm run test jugadores 2>&1
```

---

## 🎓 Fórmulas Comunes de Masa Muscular

| Método | Fórmula | Parámetros |
|--------|---------|------------|
| **Basada en % Grasa** | MM = Peso * (1 - %Grasa/100) | Peso, %Grasa |
| **Brozek** | %Grasa = (495/Densidad) - 450 | Densidad corporal |
| **Siri** | %Grasa = (495/Densidad) - 450 | Densidad corporal |
| **Katch-McArdle** | LBM = 370 + (21.6 * Peso) | Peso (IMC-based) |
| **Bioimpedancia** | FFMI = MM / (Altura²) | Medición directa |

**Nota:** El equipo deportivo debe confirmar cuál es la más adecuada.

---

## 📋 Decisión Requerida del Usuario

Antes de proceder, confirma:

1. ¿Conoces la fórmula exacta de masa muscular que usa el equipo?
2. ¿Qué campos antropométricos están disponibles en las mediciones?
3. ¿Debe ser % de masa muscular o valor absoluto (kg)?
4. ¿Hay rango de valores normales según edad/sexo?
5. ¿Dónde debe exponerse? ¿En un endpoint separado o incluido en mediciones?

---

## ⏭️ Siguiente Checkpoint

Una vez completado el análisis (15-30 min), procederemos con:
- Implementación de cálculo (si falta)
- Tests unitarios
- Validación de rangos
- Exposición en API
- Documentación completa

---

**📝 Documento: 2026-11-26 - Copilot AI**

*Próximo paso: Iniciar análisis de código existente*

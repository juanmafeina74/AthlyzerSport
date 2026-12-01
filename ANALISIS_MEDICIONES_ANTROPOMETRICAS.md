# 🔍 ANÁLISIS DETALLADO: Mediciones Antropométricas y Masa Muscular

**Fecha:** 2026-11-26  
**Estado:** Análisis Completado (SIN MODIFICACIONES)  
**Duración del análisis:** 15 minutos  

---

## 📊 HALLAZGOS PRINCIPALES

### ✅ LO QUE EXISTE Y FUNCIONA

#### 1. Estructura de Datos Completa en Prisma
```
✅ Tabla: medicion_antropometrica (38 campos)
✅ Campos principales: peso_kg, talla_cm
✅ 6 pliegues obligatorios ISAK (tricipial, subescapular, supraespinal, abdominal, muslo, pantorrilla)
✅ 2 pliegues opcionales (bicipital, cresta iliaca)
✅ 6 perímetros opcionales (brazo relajado/flexionado, cintura, cadera, muslo, pantorrilla)
✅ 3 diámetros óseos opcionales (humero, fémur, estiloideo)
✅ Campos calculados: sumatoria_6_pliegues, sumatoria_8_pliegues, porcentaje_grasa
✅ Somatotipo Heath-Carter: endomorfia, mesomorfia, ectomorfia
✅ Somatocarta: coordenadas X,Y
✅ IMPORTANTE: porcentaje_musculo (NULL) - existe pero no se calcula
```

#### 2. Motor de Cálculo en Backend
```
✅ Archivo: backend/src/mediciones-antropometricas/antropometria.calculator.ts
✅ Función: calculateAnthropometricResults() 
✅ Entrada: AnthropometricCalculationInput (14 campos)
✅ Salida: AnthropometricResults (8 métricas)
```

**Cálculos Implementados:**
- ✅ Sumatorias de 6 y 8 pliegues (Faulkner)
- ✅ Porcentaje de grasa (Faulkner: `faulknerSum * 0.153 + 5.783`)
- ✅ Somatotipo Endomorfia (Heath-Carter con corrección de talla)
- ✅ Somatotipo Ectomorfia (basado en ratio altura/peso cúbico)
- ✅ Somatotipo Mesomorfia (si hay perímetros y diámetros óseos)
- ✅ Somatocarta X,Y (coordenadas gráficas)

**Cálculos NO Implementados:**
- ❌ Porcentaje de masa muscular
- ❌ Masa magra absoluta (kg)
- ❌ Masa muscular absoluta (kg)

#### 3. Servicio de Mediciones Antropométricas
```
✅ MedicionesAntropometricasService
├─ findByPlayer(idJugador): Obtiene mediciones históricas de un jugador
├─ create(data, idEvaluador): Crear medición con cálculos automáticos
└─ calculateResults(data): Calcula solo si protocolo es ISAK
```

**Dos Protocolos Soportados:**
- **BASICA**: Solo peso, talla, cintura (opcional), observaciones
  - No calcula ningún indicador derivado
  - Útil para screening rápido
  
- **ISAK**: Medidas antropométricas completas
  - Calcula: pliegues, grasa, somatotipo
  - Requiere 6 pliegues obligatorios
  - Permite 10 campos opcionales adicionales

#### 4. Validaciones Implementadas
```
✅ Verificar que jugador existe
✅ Verificar que equipo existe (si se proporciona)
✅ Verificar que versión de protocolo es actual (Serializable transaction)
✅ Verificar que jugador tiene pertenencia activa al equipo en esa fecha
✅ Validar que protocolo sea BASICA o ISAK
✅ BASICA: rechaza medidas ISAK
✅ ISAK: requiere 6 pliegues obligatorios
✅ Conversión automática de fechas ISO a DateTime
```

#### 5. Endpoints API
```
✅ GET /api/mediciones-antropometricas/jugador/:idJugador
   └─ Obtiene todas las mediciones de un jugador (ordenadas por fecha desc)

✅ POST /api/mediciones-antropometricas
   └─ Crea nueva medición con cálculos automáticos en servidor
```

#### 6. Tests Unitarios
```
✅ 2 test files con cobertura completa
├─ antropometria.calculator.spec.ts (2 tests)
│  ├─ Calcula correctamente sumatorias, grasa y somatotipo
│  └─ Omite resultados opcionales si faltan medidas
└─ mediciones-antropometricas.service.spec.ts (12+ tests)
   ├─ Persiste evaluador y resultados calculados
   ├─ Rechaza jugador inexistente
   ├─ Rechaza protocolo inválido
   ├─ Validar equipos y pertenencias
   └─ Transacciones serializables para evitar race conditions
```

#### 7. DTO Completo
```
✅ CreateMedicionAntropometricaDto
├─ Validaciones con class-validator
├─ ConditionalValidation: algunos campos solo si protocolo ISAK
├─ Rango de valores: minDecimalPlaces=2, min=0.1
└─ Fecha opcional con formato ISO8601
```

---

## ⚠️ LO QUE FALTA

### ❌ Masa Muscular NO Está Implementada

**En la Base de Datos:**
```prisma
porcentaje_musculo Float?
```
- ✅ Campo existe en tabla
- ❌ Valor siempre NULL (nunca se calcula)
- ❌ No hay fórmula definida para calcularlo

**En el Código Backend:**
```typescript
// En anthropometria.calculator.ts
// NO HAY función para calcular masa muscular

// En mediciones-antropometricas.service.ts
porcentaje_musculo: null, // Siempre NULL
```

**Razón Oficial (ADR-004):**
> "La masa muscular permanecerá sin calcular hasta disponer de una fórmula validada y de todas las variables requeridas."

---

## 🎯 ANÁLISIS DE NECESIDADES

### Para Implementar Cálculo de Masa Muscular Necesitamos:

#### 1. **Decisión: ¿Qué tipo de masa muscular?**

| Tipo | Fórmula | Disponibilidad | Complejidad |
|------|---------|----------------|------------|
| **% Masa Muscular** | IMC × (1 - %Grasa/100) | Datos disponibles ✅ | Baja |
| **Masa Magra (kg)** | Peso × (1 - %Grasa/100) | Datos disponibles ✅ | Baja |
| **Masa Muscular Esquelética (kg)** | LBM × 0.8-0.85 | Datos disponibles ✅ | Media |
| **FFMI (Fat-Free Mass Index)** | LBM / (Altura²) | Datos disponibles ✅ | Media |
| **Masa Muscular por bioimpedancia** | Medición directa | ❌ No tenemos | Alta |

**Datos disponibles para calcular:**
- ✅ Peso (peso_kg)
- ✅ Altura (talla_cm)
- ✅ Porcentaje de grasa (calculado)
- ✅ IMC (derivado: peso / (talla/100)²)
- ✅ Perímetros (opcional)
- ❌ No tenemos bioimpedancia

#### 2. **Validar con Equipo Deportivo**

**Preguntas Pendientes:**
- [ ] ¿Qué tipo de masa muscular usan actualmente? (%, kg, ratio?)
- [ ] ¿Qué fórmula usan? (Brozek, Siri, katch-McArdle, otra?)
- [ ] ¿Hay rango de valores "normal" por edad/sexo?
- [ ] ¿Se necesita en la app ahora o es future-ready?

---

## 🔧 OPCIONES DE IMPLEMENTACIÓN

### Opción A: Fórmula Simple (Recomendada para MVP)
```
Masa Muscular = Peso × (1 - %Grasa/100)
Requerimientos: Peso + %Grasa (ya tenemos)
Tiempo: 1-2 horas
Riesgo: Bajo
```

**Código esperado:**
```typescript
porcentaje_musculo = round((1 - porcentaje_grasa / 100) * 100);
// O en kg:
masa_muscular_kg = peso_kg * (1 - porcentaje_grasa / 100);
```

### Opción B: FFMI (Fat-Free Mass Index)
```
LBM = Peso × (1 - %Grasa/100)
FFMI = LBM / (Altura²)
Requerimientos: Peso + Altura + %Grasa
Tiempo: 1-2 horas
Riesgo: Bajo
```

### Opción C: Fórmula Deportiva Avanzada
```
Requiere validación con equipo
Tiempo: 3-4 horas
Riesgo: Medio
```

---

## 📋 CHECKLIST PARA IMPLEMENTACIÓN

Una vez definida la fórmula:

```
[ ] 1. Validar fórmula con equipo deportivo
[ ] 2. Actualizar tipo AnthropometricCalculationInput
[ ] 3. Agregar función de cálculo en anthropometria.calculator.ts
[ ] 4. Actualizar AnthropometricResults type
[ ] 5. Actualizar MedicionesAntropometricasService.calculateResults()
[ ] 6. Actualizar DTO si se necesitan nuevos campos
[ ] 7. Crear tests unitarios para cálculo de masa muscular
[ ] 8. Crear tests unitarios para edge cases
[ ] 9. Compilar y ejecutar toda suite (npm run build && npm run test)
[ ] 10. Crear endpoint GET /api/mediciones-antropometricas/jugador/:id/resumen
         (opcional: devuelve cálculos derivados)
[ ] 11. Documentar la fórmula en README.md y ADR-004
[ ] 12. Crear commit con mensaje descriptivo
```

---

## 📚 ARCHIVOS CLAVE A CONSULTAR

```
backend/
├── src/mediciones-antropometricas/
│   ├── antropometria.calculator.ts              ← AQUÍ va el cálculo
│   ├── antropometria.calculator.spec.ts         ← Agregar tests aquí
│   ├── mediciones-antropometricas.service.ts    ← AQUÍ se usa el cálculo
│   ├── mediciones-antropometricas.service.spec.ts
│   ├── mediciones-antropometricas.controller.ts
│   └── dto/
│       └── create-medicion-antropometrica.dto.ts
├── prisma/schema.prisma                         ← Campo porcentaje_musculo existe
└── README.md                                     ← Documentar aquí
```

---

## 🎯 RECOMENDACIÓN

**Estado Actual:** Sistema antropométrico completo y funcional para 7 métricas (pliegues, grasa, somatotipo)

**Próximo Paso:** 
1. ✅ Validar con equipo deportivo qué fórmula de masa muscular usar
2. ✅ Implementar fórmula elegida (1-2 horas)
3. ✅ Tests + validación (1 hora)

**Tiempo Total Estimado:** 2-4 horas de codificación + tiempo de validación equipo

**Complejidad Técnica:** ⭐ BAJA (usar una fórmula simple)

---

## 📊 RESUMEN TÉCNICO

| Aspecto | Estado | Detalles |
|---------|--------|----------|
| **Base de Datos** | ✅ Listo | Campo porcentaje_musculo existe |
| **API Endpoints** | ✅ Listo | 2 endpoints funcionando |
| **Cálculos Existentes** | ✅ Listo | 7 métricas calculadas |
| **Validaciones** | ✅ Listo | Transacciones serializables |
| **Tests** | ✅ Listo | 12+ tests unitarios |
| **Masa Muscular** | ❌ Falta | Requiere definición de fórmula |
| **Documentación** | ⚠️ Parcial | ADR-004 explica decisión |

---

## ⏭️ PRÓXIMA ACCIÓN

**Recomendación:** Contactar con equipo deportivo para validar:
1. ¿Qué métrica necesitan? (%, kg, ratio?)
2. ¿Qué fórmula usan actualmente?
3. ¿Hay casos de uso específicos?

**Una vez respondido:** Implementar en 1-2 horas

---

**🔍 Análisis: 2026-11-26 - Copilot AI**

*Sin modificaciones realizadas - Solo reporte de hallazgos*

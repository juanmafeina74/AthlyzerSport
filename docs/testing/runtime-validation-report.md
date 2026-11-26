# Validacion De Cuestionarios De Rendimiento

Fecha: 2026-10-20.
Alcance: tablas Wellness/Esfuerzo, migracion, importacion administrativa CSV y consulta desde React.

## Entorno

- Node.js v26.8.2, Windows y PostgreSQL local real.
- Docker no disponible en PATH. No se sustituye PostgreSQL por mocks en las pruebas de persistencia: se usan esquemas temporales independientes con todas las migraciones y limpieza posterior.
- Chromium de Playwright instalado con `npx playwright install chromium`.
- Frontend Vite en `http://localhost:5173`; API habitual en `http://localhost:3000/api`, arranque confirmado con HTTP 200.
- La prueba de navegador usa una instancia NestJS con puerto aleatorio y PostgreSQL aislado. Reenvia las solicitudes de la URL API fija del frontend a esa instancia, sin simular respuestas ni modificar configuracion productiva.

## Resultados Finales

| Comprobacion | Resultado | Codigo de salida |
|---|---|---|
| `npx prisma validate` | Esquema valido | 0 |
| `npx prisma generate` | Cliente generado | 0 |
| `npx prisma migrate deploy` | Migracion de rendimiento aplicada en base local | 0 |
| `npm test` en backend | 80 pruebas unitarias correctas, 13 archivos | 0 |
| `npm run test:e2e -- protected-endpoints.e2e-spec.ts` | 61 pruebas HTTP correctas | 0 |
| Suite PostgreSQL con `TEST_RENDIMIENTO_DB=1` y `TEST_RENDIMIENTO_BROWSER=1` | 5 pruebas correctas, sin errores asincronos | 0 |
| `npm run lint` en backend | Sin incidencias | 0 |
| `npm run build` en backend | Compilacion correcta | 0 |
| `npm run build` en frontend | TypeScript y bundle correctos | 0 |
| `git diff --check` | Sin errores de whitespace | 0 |

## Cobertura

- Ambos formatos originales con datos ficticios: lectura CSV, validacion, previsualizacion, confirmacion, escritura y lectura del historial.
- BOM, CRLF, comillas, campos multilinea, decimales, encabezados incorrectos, numeros vacios y sintomas inconsistentes.
- Conversion de zona horaria, fechas imposibles y horas ambiguas/inexistentes durante cambios horarios.
- Ausencia de token (401), roles no administradores (403), DTOs anidados, filtros invalidos e intento de suplantar el importador.
- Coincidencias ambiguas sin asignacion automatica, pertenencias historicas y dia evaluado editable.
- Reimportacion, repeticiones en un archivo, concurrencia, rechazo atomico de lote invalido y proteccion del historial frente a borrados.
- Cuatro recorridos Chromium: Wellness y Esfuerzo en 1440x1000 y 390x844, con API y PostgreSQL reales. Sin errores JavaScript ni desbordamiento horizontal de pagina; las tablas tienen scroll propio.
- Capturas `athlyzer-{wellness,esfuerzo}-{desktop,mobile}-preview.png` en el directorio temporal del sistema, revisadas en escritorio y movil.

## Limites Y Observaciones

- No se incorporaron respuestas personales reales ni se modificaron fichas para las pruebas. Solo se aplico la migracion aditiva en el esquema habitual.
- No se valida Google Forms/Sheets en vivo: el alcance es la importacion de CSV exportado.
- Falta confirmar escalas, politicas de correccion/retencion y acceso de otros roles. No hay puntuaciones deportivas ni calculo de carga.
- Un CSV sin identificador estable no permite distinguir inequívocamente respuestas editadas o personas con igual identidad textual y contenido/instante identicos. Requiere revision administrativa.
- La comparacion global esquema/base detecta dos indices de posiciones que existen en la base pero no en Prisma (`jugador.id_posicion_preferida`, `jugador_equipo.id_posicion`). No se modifican por ser ajenos a este cambio. La migracion de rendimiento se aplica y se prueba desde cero en esquema aislado.
- npm informa vulnerabilidades en dependencias: 14 en backend y 8 en frontend. No se ha realizado una remediacion de seguridad ni se atribuyen a una dependencia concreta sin analisis.

## Veredicto

Arranque: PASS. Unitarias: PASS (80). HTTP: PASS (61). PostgreSQL y navegador: PASS (5, incluidos cuatro recorridos de interfaz). Compilacion y lint: PASS.
La validacion confirma el alcance CSV solicitado; no acredita escalas clinicas, una sincronizacion con Google ni una auditoria de seguridad completa.
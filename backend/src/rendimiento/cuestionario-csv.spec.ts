import { leerCuestionario } from './cuestionario-csv.js';

export const cabeceraWellness = 'Marca de temps,NOMBRE Y APELLIDO,Equipo,CALIDAD DE SUEÑO - Sueño,ESTRÉS - Estrés,FATIGA - Fatiga,DOLOR MUSCULAR - Dolor Muscular,ESTADO DE ÁNIMO,¿TIENES ALGÚN SÍNTOMA DE MALESTAR Ó RESPIRATORIO?,SI TIENES SÍNTOMAS INDICA CUÁL';
export const cabeceraEsfuerzo = 'Marca de temps,NOMBRE Y APELLIDO,EQUIPO,INDICA LA PERCEPCIÓN DE ESFUERZO DEL ENTRENAMIENTO FÍSICO,INDICA LA PERCEPCIÓN DE ESFUERZO DEL ENTRENAMIENTO TÉCNICO - TÁCTICO';
const respuesta = '20/10/2026 12:19:09,Ana Garcia,Equipo A,1,1,4,3,6,No,';

describe('CSV de rendimiento', () => {
  it('lee wellness y convierte la hora local a UTC', () => {
    const [fila] = leerCuestionario(`${cabeceraWellness}\n${respuesta}`, 'WELLNESS', 'Europe/Madrid');
    expect(fila.errores).toEqual([]);
    expect(fila.fecha_respuesta).toBe('2026-10-20T10:19:09.000Z');
    expect(fila.fecha_registro).toBe('2026-10-20');
    expect(fila.valores).toMatchObject({ fatiga: 4, estado_animo: 6, tiene_sintomas: false });
  });

  it('lee esfuerzo con decimales sin calcular carga', () => {
    const [fila] = leerCuestionario(`${cabeceraEsfuerzo}\n20/10/2026 13:28:33,Ana Garcia,Equipo A,"2,5",3`, 'ESFUERZO', 'Europe/Madrid');
    expect(fila.errores).toEqual([]);
    expect(fila.valores).toEqual({ rpe_fisico: 2.5, rpe_tecnico_tactico: 3 });
  });

  it('soporta BOM, CRLF y campos entrecomillados con saltos de linea', () => {
    const [fila] = leerCuestionario(`\uFEFF${cabeceraWellness}\r\n${respuesta.replace('No,', 'Si,"Tos, leve\npor la manana"')}`, 'WELLNESS', 'Europe/Madrid');
    expect(fila.errores).toEqual([]);
    expect(fila.valores).toMatchObject({ detalle_sintomas: 'Tos, leve\npor la manana' });
  });

  it('mantiene la huella al reexportar con comillas o CRLF', () => {
    const first = leerCuestionario(`${cabeceraWellness}\n${respuesta}`, 'WELLNESS', 'Europe/Madrid')[0];
    const second = leerCuestionario(`${cabeceraWellness}\r\n${respuesta.replace('Ana Garcia', '"Ana Garcia"')}`, 'WELLNESS', 'Europe/Madrid')[0];
    expect(first.clave_origen).toBe(second.clave_origen);
  });

  it.each(['31/02/2026 12:19:09', '25/10/2026 2:30:00', '29/03/2026 2:30:00'])('rechaza fecha invalida o ambigua: %s', timestamp => {
    const [fila] = leerCuestionario(`${cabeceraWellness}\n${respuesta.replace('20/10/2026 12:19:09', timestamp)}`, 'WELLNESS', 'Europe/Madrid');
    expect(fila.errores.length).toBeGreaterThan(0);
  });

  it('rechaza numeros vacios y sintomas inconsistentes', () => {
    expect(leerCuestionario(`${cabeceraWellness}\n${respuesta.replace(',1,1,', ',,1,')}`, 'WELLNESS', 'Europe/Madrid')[0].errores.length).toBeGreaterThan(0);
    expect(leerCuestionario(`${cabeceraWellness}\n${respuesta.replace('No,', 'No,Tos')}`, 'WELLNESS', 'Europe/Madrid')[0].errores.length).toBeGreaterThan(0);
  });

  it('rechaza columnas de otro formulario y zonas desconocidas', () => {
    expect(() => leerCuestionario(`${cabeceraWellness}\n${respuesta}`, 'ESFUERZO', 'Europe/Madrid')).toThrow();
    expect(() => leerCuestionario(`${cabeceraWellness}\n${respuesta}`, 'WELLNESS', 'Zona/Inexistente')).toThrow();
  });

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
      expect(fila.errores).toEqual([]);
    });

    it('no auto-mapea si hay múltiples coincidencias de jugador', () => {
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
      expect(fila.errores).toEqual([]);
    });
  });
});
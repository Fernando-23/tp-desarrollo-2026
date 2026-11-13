import { describe, expect, test } from '@jest/globals';
import { Postulacion } from '../../domain/Postulacion.js';
import { EstadoPostulacion } from '../../domain/enums/EstadoPostulacion.js';
import { OrigenBaja } from '../../domain/enums/OrigenBaja.js';
import { DomainError } from '../../domain/errors/DomainError.js';
import { ConflictError } from '../../domain/errors/ConflictError.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Perfil } from '../../domain/Perfil.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Habilidad } from '../../domain/Habilidad.js';

const crearDatos = () => {
  const personaColaboradora = new PersonaColaboradora({ nombre: 'Ana', apellido: 'Pérez',
    habilidades: [new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' })] });
  const colectivo = new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
  const proyecto = new Proyecto({
    titulo: 'Proyecto', descripcion: 'Proyecto de prueba', colectivo,
    fechaLimite: new Date(Date.now() + 86400000),
    enlaceSistemaEnFuncionamiento: 'https://example.com', enlaceCodigoFuente: 'https://github.com/example/repo',
  });
  const perfil = new Perfil({
    nombre: 'Frontend', descripcion: 'Desarrollo de interfaces', proyecto,
    unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'],
    habilidadesRequeridas: [new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' })],
  });
  return { personaColaboradora, perfil };
};

describe('Baja permanente de una participación', () => {
  test.each(Object.values(OrigenBaja))('registra origen %s y libera cupo conservando fechas anteriores', origen => {
    const { personaColaboradora, perfil } = crearDatos();
    perfil.actualizar({ limiteColaboraciones: 1 });
    const postulacion = perfil.postular(personaColaboradora, { esAnonima: true });
    postulacion.aceptar();
    const fechaPostulacion = postulacion.fechaPostulacion;
    const fechaRevision = postulacion.fechaRevision;
    expect(perfil.tieneCupoDisponible()).toBe(false);

    expect(postulacion.darDeBaja(origen)).toBe(postulacion);

    expect(postulacion.estado).toBe(EstadoPostulacion.BAJA);
    expect(postulacion.origenBaja).toBe(origen);
    expect(postulacion.fechaBaja).toBeInstanceOf(Date);
    expect(postulacion.fechaPostulacion).toBe(fechaPostulacion);
    expect(postulacion.fechaRevision).toBe(fechaRevision);
    expect(postulacion.esAnonima).toBe(true);
    expect(perfil.tieneCupoDisponible()).toBe(true);
    expect(perfil.postulaciones).toEqual([postulacion]);
    expect(personaColaboradora.postulaciones[0]).toBe(postulacion);
    expect(() => postulacion.aceptar()).toThrow(ConflictError);
    expect(() => postulacion.rechazar()).toThrow(ConflictError);
  });

  test.each([EstadoPostulacion.PENDIENTE, EstadoPostulacion.RECHAZADA, EstadoPostulacion.BAJA])('impide dar de baja una %s sin modificar fechas/origen', estado => {
    const postulacion = new Postulacion({ ...crearDatos(), estado });
    const anterior = { ...postulacion };

    expect(() => postulacion.darDeBaja(OrigenBaja.COLECTIVO)).toThrow(ConflictError);
    expect({ ...postulacion }).toEqual(anterior);
  });

  test.each([undefined, null, 'OTRO'])('rechaza origen inválido %p antes de mutar la aceptada', origen => {
    const postulacion = new Postulacion({ ...crearDatos(), estado: EstadoPostulacion.ACEPTADA });

    expect(() => postulacion.darDeBaja(origen)).toThrow(DomainError);
    expect(postulacion.estado).toBe(EstadoPostulacion.ACEPTADA);
    expect(postulacion.fechaBaja).toBeNull();
  });

  test.each([null, '2026-01-01', new Date(NaN)])('rechaza fecha de baja inválida %p', fecha => {
    const postulacion = new Postulacion({ ...crearDatos(), estado: EstadoPostulacion.ACEPTADA });

    expect(() => postulacion.darDeBaja(OrigenBaja.COLECTIVO, fecha)).toThrow(DomainError);
    expect(postulacion.estado).toBe(EstadoPostulacion.ACEPTADA);
  });

  test('permite baja con proyecto cerrado y no reescribe una baja anterior', () => {
    const { personaColaboradora, perfil } = crearDatos();
    const postulacion = perfil.postular(personaColaboradora).aceptar();
    perfil.proyecto.cerrar();
    const fecha = new Date();
    postulacion.darDeBaja(OrigenBaja.COLECTIVO, fecha);

    expect(() => postulacion.darDeBaja(OrigenBaja.PERSONA_COLABORADORA)).toThrow(ConflictError);
    expect(postulacion.fechaBaja).toBe(fecha);
    expect(postulacion.origenBaja).toBe(OrigenBaja.COLECTIVO);
  });
});

describe('Postulacion', () => {
  test.each(Object.values(EstadoPostulacion).flatMap(estado => [false, true].map(esAnonima => [estado, esAnonima])))('solo ACEPTADA habilita compartir datos: %s, anónima %s', (estado, esAnonima) => {
    const postulacion = new Postulacion({ ...crearDatos(), estado, esAnonima });

    expect(postulacion.habilitaCompartirDatos()).toBe(estado === EstadoPostulacion.ACEPTADA);
  });

  test('crea pendiente con fecha actual y sin revisión ni baja', () => {
    const antes = Date.now();
    const postulacion = new Postulacion(crearDatos());

    expect(postulacion.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(postulacion.estado).toBe(EstadoPostulacion.PENDIENTE);
    expect(postulacion.fechaPostulacion.getTime()).toBeGreaterThanOrEqual(antes);
    expect(postulacion.fechaPostulacion.getTime()).toBeLessThanOrEqual(Date.now());
    expect(postulacion.esAnonima).toBe(false);
    expect(postulacion.fechaRevision).toBeNull();
    expect(postulacion.fechaBaja).toBeNull();
    expect(postulacion.origenBaja).toBeNull();
  });

  test('conserva los datos explícitos de una postulación sin modificar las entidades relacionadas', () => {
    const datos = crearDatos();
    const configuracion = {
      ...datos, id: 'postulacion-1', estado: EstadoPostulacion.BAJA, esAnonima: true,
      fechaPostulacion: new Date('2026-01-01'), fechaRevision: new Date('2026-01-02'),
      fechaBaja: new Date('2026-01-03'), origenBaja: OrigenBaja.COLECTIVO,
    };
    const personaAntes = { ...datos.personaColaboradora };
    const perfilAntes = { ...datos.perfil };
    const postulacion = new Postulacion(configuracion);

    expect(postulacion).toMatchObject(configuracion);
    expect(postulacion.personaColaboradora).toBe(datos.personaColaboradora);
    expect(postulacion.perfil).toBe(datos.perfil);
    expect({ ...datos.personaColaboradora }).toEqual(personaAntes);
    expect({ ...datos.perfil }).toEqual(perfilAntes);
  });

  test.each([
    { personaColaboradora: null }, { personaColaboradora: {} },
    { perfil: null }, { perfil: {} },
    { estado: 'DESCONOCIDO' }, { estado: null },
    { esAnonima: 'true' }, { esAnonima: 1 },
    { fechaPostulacion: null }, { fechaPostulacion: new Date(NaN) },
    { fechaRevision: '2026-01-02' }, { fechaRevision: new Date(NaN) },
    { fechaBaja: false }, { fechaBaja: new Date(NaN) },
    { origenBaja: 'OTRO' },
  ])('rechaza atributos inválidos: %p', configuracion => {
    expect(() => new Postulacion({ ...crearDatos(), ...configuracion })).toThrow(DomainError);
  });
});

describe('Postulación a un perfil', () => {
  test('crea una pendiente con una habilidad requerida y comparte la misma instancia con el perfil y la persona', () => {
    const { personaColaboradora, perfil } = crearDatos();
    const otros = crearDatos();
    expect(personaColaboradora.habilidades).toHaveLength(1);
    expect(perfil.habilidadesRequeridas).toHaveLength(1);

    const postulacion = perfil.postular(personaColaboradora);

    expect(postulacion).toBeInstanceOf(Postulacion);
    expect(postulacion.estado).toBe(EstadoPostulacion.PENDIENTE);
    expect(postulacion.personaColaboradora).toBe(personaColaboradora);
    expect(postulacion.perfil).toBe(perfil);
    expect(perfil.postulaciones).toEqual([postulacion]);
    expect(perfil.postulaciones[0]).toBe(personaColaboradora.postulaciones[0]);
    expect(personaColaboradora.postulaciones).toHaveLength(1);
    expect(personaColaboradora).not.toHaveProperty("colaboraciones");
    expect(perfil.proyecto).not.toHaveProperty("colaboraciones");
    expect(otros.perfil.postulaciones).toHaveLength(0);
    expect(otros.personaColaboradora.postulaciones).toHaveLength(0);
  });

  test('permite coincidencia parcial sin exigir todas las habilidades ni mensajería', () => {
    const { personaColaboradora, perfil } = crearDatos();
    perfil.agregarHabilidadRequerida(new Habilidad({ codigo: 'node.js', titulo: 'Node.js', descripcion: 'Backend' }));
    expect(perfil.cumpleRequisitos(personaColaboradora)).toBe(false);
    expect(personaColaboradora.aceptaMensajeriaInterna).toBe(false);
    expect(perfil.postular(personaColaboradora).estado).toBe(EstadoPostulacion.PENDIENTE);
  });

  test.each(['sin habilidades', 'solo opcionales'])('rechaza %s sin modificar las colecciones', caso => {
    const { personaColaboradora, perfil } = crearDatos();
    const opcional = new Habilidad({ codigo: 'css', titulo: 'CSS', descripcion: 'Estilos' });
    perfil.agregarHabilidadOpcional(opcional);
    personaColaboradora.habilidades = caso === 'sin habilidades' ? [] : [opcional];

    expect(() => perfil.postular(personaColaboradora)).toThrow('al menos una de las habilidades requeridas');
    expect(perfil.postulaciones).toHaveLength(0);
    expect(personaColaboradora.postulaciones).toHaveLength(0);
  });

  test('permite postularse de forma anónima', () => {
    const { personaColaboradora, perfil } = crearDatos();
    const postulacion = perfil.postular(personaColaboradora, { esAnonima: true });

    expect(postulacion.esAnonima).toBe(true);
    expect(personaColaboradora.postulaciones[0]).toBe(postulacion);
  });

  test.each([
    ['deshabilitada', proyecto => { proyecto.busquedaAbierta = false; }],
    ['vencida', proyecto => { proyecto.busquedaAbiertaHasta = new Date('2020-01-01'); }],
    ['proyecto cerrado', proyecto => { proyecto.cerrar(); }],
  ])('rechaza la postulación con búsqueda %s sin modificar las colecciones', (_caso, configurar) => {
    const { personaColaboradora, perfil } = crearDatos();
    configurar(perfil.proyecto);

    expect(() => perfil.postular(personaColaboradora)).toThrow(ConflictError);
    expect(perfil.postulaciones).toHaveLength(0);
    expect(personaColaboradora.postulaciones).toHaveLength(0);
  });

  test('permite recibir más postulaciones que el límite de colaboraciones', () => {
    const { personaColaboradora, perfil } = crearDatos();
    perfil.actualizar({ limiteColaboraciones: 1 });
    const otraPersona = crearDatos().personaColaboradora;

    const primera = perfil.postular(personaColaboradora);
    const segunda = perfil.postular(otraPersona);

    expect(perfil.postulaciones).toEqual([primera, segunda]);
    expect(primera.estado).toBe(EstadoPostulacion.PENDIENTE);
    expect(segunda.estado).toBe(EstadoPostulacion.PENDIENTE);
  });

  test('una opción inválida no agrega postulaciones a ninguna colección', () => {
    const { personaColaboradora, perfil } = crearDatos();

    expect(() => perfil.postular(personaColaboradora, { esAnonima: 'true' })).toThrow(DomainError);
    expect(perfil.postulaciones).toHaveLength(0);
    expect(personaColaboradora.postulaciones).toHaveLength(0);
  });
});

describe('Revisión de postulaciones', () => {
  test('acepta una pendiente, registra la revisión y refleja el cambio en ambas colecciones', () => {
    const { personaColaboradora, perfil } = crearDatos();
    const postulacion = perfil.postular(personaColaboradora);
    const antes = Date.now();

    expect(postulacion.aceptar()).toBe(postulacion);

    expect(postulacion.estado).toBe(EstadoPostulacion.ACEPTADA);
    expect(postulacion.fechaRevision.getTime()).toBeGreaterThanOrEqual(antes);
    expect(postulacion.fechaRevision.getTime()).toBeLessThanOrEqual(Date.now());
    expect(personaColaboradora.postulaciones[0].estado).toBe(EstadoPostulacion.ACEPTADA);
    expect(perfil.postulaciones[0].estado).toBe(EstadoPostulacion.ACEPTADA);
    expect(personaColaboradora).not.toHaveProperty("colaboraciones");
  });

  test('acepta hasta el límite exacto y rechaza la siguiente aceptación sin modificarla', () => {
    const { personaColaboradora, perfil } = crearDatos();
    perfil.actualizar({ limiteColaboraciones: 2 });
    const primera = perfil.postular(personaColaboradora);
    const segunda = perfil.postular(crearDatos().personaColaboradora);
    const tercera = perfil.postular(crearDatos().personaColaboradora);

    primera.aceptar();
    expect(perfil.tieneCupoDisponible()).toBe(true);
    segunda.aceptar();
    expect(perfil.tieneCupoDisponible()).toBe(false);
    expect(() => tercera.aceptar()).toThrow(ConflictError);
    expect(tercera.estado).toBe(EstadoPostulacion.PENDIENTE);
    expect(tercera.fechaRevision).toBeNull();
    expect(perfil.postulaciones.filter(p => p.estado === EstadoPostulacion.ACEPTADA)).toHaveLength(2);
  });

  test('sin límite permite aceptar todas las postulaciones', () => {
    const { personaColaboradora, perfil } = crearDatos();
    perfil.postular(personaColaboradora).aceptar();
    perfil.postular(crearDatos().personaColaboradora).aceptar();

    expect(perfil.tieneCupoDisponible()).toBe(true);
    expect(perfil.postulaciones.every(p => p.estado === EstadoPostulacion.ACEPTADA)).toBe(true);
  });

  test('las pendientes, rechazadas y bajas no consumen cupo', () => {
    const { personaColaboradora, perfil } = crearDatos();
    perfil.actualizar({ limiteColaboraciones: 1 });
    const pendiente = perfil.postular(personaColaboradora);
    const rechazada = perfil.postular(crearDatos().personaColaboradora);
    rechazada.rechazar();
    perfil.postulaciones.push(new Postulacion({
      personaColaboradora: crearDatos().personaColaboradora, perfil,
      estado: EstadoPostulacion.BAJA, fechaRevision: new Date(), fechaBaja: new Date(), origenBaja: OrigenBaja.COLECTIVO,
    }));

    expect(perfil.tieneCupoDisponible()).toBe(true);
    pendiente.aceptar();
    expect(perfil.tieneCupoDisponible()).toBe(false);
  });

  test('rechaza una pendiente y registra la revisión aunque el cupo esté completo', () => {
    const { personaColaboradora, perfil } = crearDatos();
    perfil.actualizar({ limiteColaboraciones: 1 });
    perfil.postular(personaColaboradora).aceptar();
    const pendiente = perfil.postular(crearDatos().personaColaboradora);
    const antes = Date.now();

    expect(pendiente.rechazar()).toBe(pendiente);

    expect(pendiente.estado).toBe(EstadoPostulacion.RECHAZADA);
    expect(pendiente.fechaRevision.getTime()).toBeGreaterThanOrEqual(antes);
    expect(pendiente.fechaRevision.getTime()).toBeLessThanOrEqual(Date.now());
    expect(perfil.tieneCupoDisponible()).toBe(false);
  });

  test.each([
    [EstadoPostulacion.ACEPTADA, 'aceptar'], [EstadoPostulacion.ACEPTADA, 'rechazar'],
    [EstadoPostulacion.RECHAZADA, 'aceptar'], [EstadoPostulacion.RECHAZADA, 'rechazar'],
    [EstadoPostulacion.BAJA, 'aceptar'], [EstadoPostulacion.BAJA, 'rechazar'],
  ])('impide revisar nuevamente una postulación %s mediante %s', (estado, operacion) => {
    const fechaRevision = new Date('2026-01-01');
    const postulacion = new Postulacion({ ...crearDatos(), estado, fechaRevision });

    expect(() => postulacion[operacion]()).toThrow(ConflictError);
    expect(postulacion.estado).toBe(estado);
    expect(postulacion.fechaRevision).toBe(fechaRevision);
  });

  test('permite revisar una pendiente después de cerrar la búsqueda', () => {
    const { personaColaboradora, perfil } = crearDatos();
    const postulacion = perfil.postular(personaColaboradora);
    perfil.proyecto.busquedaAbierta = false;

    postulacion.aceptar();

    expect(postulacion.estado).toBe(EstadoPostulacion.ACEPTADA);
  });

  test('el cupo de otro perfil no afecta la aceptación', () => {
    const { personaColaboradora, perfil } = crearDatos();
    const otroPerfil = new Perfil({ ...perfil, id: undefined, limiteColaboraciones: 1 });
    perfil.actualizar({ limiteColaboraciones: 1 });
    perfil.postular(personaColaboradora).aceptar();

    const postulacion = otroPerfil.postular(crearDatos().personaColaboradora);
    postulacion.aceptar();

    expect(postulacion.estado).toBe(EstadoPostulacion.ACEPTADA);
    expect(otroPerfil.tieneCupoDisponible()).toBe(false);
  });
});

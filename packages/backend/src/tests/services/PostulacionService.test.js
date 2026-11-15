import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { serialize, deserialize } from 'node:v8';
import { PostulacionService } from '../../services/PostulacionService.js';
import { ColaboradorService } from '../../services/ColaboradorService.js';
import { PostulacionRepository } from '../../repositories/PostulacionRepository.js';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { PostulacionModel } from '../../models/PostulacionModel.js';
import { ProyectoModel } from '../../models/ProyectoModel.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { EstadoPostulacion } from '../../domain/enums/EstadoPostulacion.js';
import { ConflictError } from '../../domain/errors/ConflictError.js';
import { ColectivoNotFoundError } from '../../domain/errors/ColectivoErrors.js';
import { PostulacionNotFoundError } from '../../domain/errors/PostulacionErrors.js';
import { ColaboradorNotFoundError } from '../../domain/errors/ColaboradorErrors.js';
import { ProyectoNotFoundError } from '../../domain/errors/ProyectoErrors.js';
import { PerfilNotFoundError } from '../../domain/errors/PerfilErrors.js';

const copiar = valor => deserialize(serialize(valor));
const coincide = (doc, filtro) => Object.entries(filtro).every(([campo, valor]) => {
    if (campo === '$or') return valor.some(opcion => coincide(doc, opcion));
    if (valor && typeof valor === 'object' && '$in' in valor) return valor.$in.includes(doc[campo]);
    return doc[campo] === valor;
});
const modeloAislado = Modelo => {
    const documentos = new Map();
    return {
        documentos,
        updateOne: jest.fn(async ({ _id }, { $set }) => {
            const doc = new Modelo({ _id, ...$set });
            await doc.validate();
            documentos.set(_id, copiar(doc.toObject()));
        }),
        updateMany: jest.fn(async (filtro, { $set }) => {
            const coincidentes = [...documentos.values()].filter(doc => coincide(doc, filtro));
            const cambios = await Promise.all(coincidentes.map(async anterior => {
                const doc = new Modelo({ ...anterior, ...$set });
                await doc.validate();
                return copiar(doc.toObject());
            }));
            for (const doc of cambios) documentos.set(doc._id, doc);
            return { matchedCount: cambios.length, modifiedCount: cambios.length };
        }),
        findById: jest.fn(id => ({ lean: async () => copiar(documentos.get(id) ?? null) })),
        find: jest.fn(filtro => ({ lean: async () => copiar([...documentos.values()].filter(doc => coincide(doc, filtro ?? {}))) })),
    };
};

describe('PostulacionService', () => {
    let service, postulaciones, proyectos, colectivoService, modeloProyectos, modeloPostulaciones;
    let colectivos, colectivo, otroColectivo, proyecto, perfil, primera, segunda, ajena;
    let personaNueva;

    beforeEach(async () => {
        colectivo = new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        otroColectivo = new Colectivo({ nombre: 'Otro colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        colectivos = new Map([[colectivo.id, colectivo], [otroColectivo.id, otroColectivo]]);
        colectivoService = { obtenerColectivoPorId: jest.fn(async id => {
            const encontrado = colectivos.get(id);
            if (!encontrado) throw new ColectivoNotFoundError(id);
            return encontrado;
        }) };
        const habilidad = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        const personas = new Map(['Ana', 'Beto', 'Carla'].map(nombre => {
            const persona = new PersonaColaboradora({ nombreFantasia: nombre, habilidades: [habilidad] });
            return [persona.id, persona];
        }));
        personaNueva = new PersonaColaboradora({ nombreFantasia: 'Dani', habilidades: [habilidad] });
        personas.set(personaNueva.id, personaNueva);
        const colaboradorRepository = { findById: async id => {
            const persona = personas.get(id);
            return persona ? new PersonaColaboradora({ ...persona }) : null;
        } };
        modeloProyectos = modeloAislado(ProyectoModel);
        modeloPostulaciones = modeloAislado(PostulacionModel);
        proyectos = new ProyectoRepository(
            { findById: async id => colectivos.get(id) },
            { buscarPorCodigo: async () => habilidad }, modeloProyectos,
        );
        postulaciones = new PostulacionRepository(colaboradorRepository, proyectos, modeloPostulaciones);
        service = new PostulacionService(postulaciones, proyectos, colectivoService, new ColaboradorService(colaboradorRepository));
        const crearProyecto = colectivoProyecto => {
            const nuevo = new Proyecto({
                titulo: 'Proyecto', descripcion: 'Prueba de postulaciones', colectivo: colectivoProyecto,
                fechaLimite: new Date(Date.now() + 86400000),
                enlaceSistemaEnFuncionamiento: 'https://example.com', enlaceCodigoFuente: 'https://github.com/example/repo',
            });
            nuevo.agregarPerfil(new Perfil({
                nombre: 'Frontend', descripcion: 'Desarrollo de interfaces', proyecto: nuevo, limiteColaboraciones: 1,
                unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'],
                habilidadesRequeridas: [habilidad],
            }));
            return nuevo;
        };
        proyecto = crearProyecto(colectivo);
        const otroProyecto = crearProyecto(otroColectivo);
        perfil = proyecto.perfiles[0];
        await proyectos.save(proyecto);
        await proyectos.save(otroProyecto);
        const [ana, beto, carla] = personas.values();
        primera = perfil.postular(ana);
        segunda = perfil.postular(beto);
        ajena = otroProyecto.perfiles[0].postular(carla);
        for (const postulacion of [primera, segunda, ajena]) await postulaciones.save(postulacion);
        jest.spyOn(postulaciones, 'save');
        jest.spyOn(postulaciones, 'findById');
    });

    test('rechaza una segunda postulación al mismo perfil mientras la anterior siga pendiente o aceptada', async () => {
        const personaId = primera.personaColaboradora.id;

        await expect(service.postular(personaId, proyecto.id, perfil.id)).rejects.toThrow(ConflictError);
        await service.aceptar(colectivo.id, primera.id);
        await expect(service.postular(personaId, proyecto.id, perfil.id, { esAnonima: true })).rejects.toThrow(ConflictError);

        expect(postulaciones.save).toHaveBeenCalledTimes(1);
        expect([...modeloPostulaciones.documentos.keys()]).toEqual([primera.id, segunda.id, ajena.id]);
    });

    test('permite volver a postularse al mismo perfil después de un rechazo o de una baja', async () => {
        const personaId = primera.personaColaboradora.id;
        await service.rechazar(colectivo.id, primera.id);
        const nueva = await service.postular(personaId, proyecto.id, perfil.id);
        await service.aceptar(colectivo.id, nueva.id);
        await service.darDeBajaPostulacion(colectivo.id, nueva.id);

        const otraVez = await service.postular(personaId, proyecto.id, perfil.id);

        expect((await postulaciones.findById(otraVez.id)).estado).toBe(EstadoPostulacion.PENDIENTE);
        expect((await service.listarPorPersona(personaId)).map(p => p.estado)).toEqual(['RECHAZADA', 'BAJA', 'PENDIENTE']);
    });

    test('la baja individual preserva otra aceptación de la misma persona en otro perfil', async () => {
        const destino = new Perfil({ ...perfil, id: undefined });
        proyecto.agregarPerfil(destino);
        await proyectos.save(proyecto);
        const otra = await service.postular(primera.personaColaboradora.id, proyecto.id, destino.id, { esAnonima: true });
        await service.aceptar(colectivo.id, primera.id);
        await service.aceptar(colectivo.id, otra.id);
        const anterior = copiar(modeloPostulaciones.documentos.get(primera.id));
        const otraAnterior = copiar(modeloPostulaciones.documentos.get(otra.id));

        const baja = await service.darDeBajaPostulacion(colectivo.id, primera.id);

        expect(baja).toMatchObject({ id: primera.id, estado: 'BAJA', origenBaja: 'COLECTIVO' });
        const guardada = await postulaciones.findById(primera.id);
        expect(guardada.fechaRevision).toEqual(anterior.fechaRevision);
        expect(guardada.fechaPostulacion).toEqual(anterior.fechaPostulacion);
        expect(guardada.perfil.tieneCupoDisponible()).toBe(true);
        expect(modeloPostulaciones.documentos.get(otra.id)).toEqual(otraAnterior);
        expect(modeloPostulaciones.documentos.get(segunda.id).estado).toBe('PENDIENTE');
        expect(modeloPostulaciones.updateMany.mock.calls[0][0]._id.$in).toEqual([primera.id]);
        const fecha = guardada.fechaBaja;
        await expect(service.darDeBajaPostulacion(colectivo.id, primera.id)).rejects.toThrow(ConflictError);
        expect((await postulaciones.findById(primera.id)).fechaBaja).toEqual(fecha);
        expect(modeloPostulaciones.updateMany).toHaveBeenCalledTimes(1);
    });

    test('la baja individual detecta un cambio concurrente sin sobrescribirlo', async () => {
        await service.aceptar(colectivo.id, primera.id);
        const actualizar = modeloPostulaciones.updateMany.getMockImplementation();
        const fecha = new Date('2026-01-01');
        modeloPostulaciones.updateMany.mockImplementationOnce(async (...args) => {
            Object.assign(modeloPostulaciones.documentos.get(primera.id), {
                estado: 'BAJA', fechaBaja: fecha, origenBaja: 'PERSONA_COLABORADORA',
            });
            return actualizar(...args);
        });

        await expect(service.darDeBajaPostulacion(colectivo.id, primera.id)).rejects.toThrow(ConflictError);
        expect(modeloPostulaciones.documentos.get(primera.id)).toMatchObject({
            estado: 'BAJA', fechaBaja: fecha, origenBaja: 'PERSONA_COLABORADORA',
        });
    });

    test.each([undefined, { esAnonima: false }, { esAnonima: true }])('crea y recupera una pendiente con coincidencia de habilidades y opciones %p', async opciones => {
        modeloProyectos.updateOne.mockClear();
        const nueva = await service.postular(personaNueva.id, proyecto.id, perfil.id, opciones);
        const recuperada = await postulaciones.findById(nueva.id);

        expect(personaNueva.habilidades).toHaveLength(1);
        expect(perfil.habilidadesRequeridas).toHaveLength(1);
        expect(recuperada).toMatchObject({
            id: nueva.id, estado: EstadoPostulacion.PENDIENTE, fechaRevision: null,
            esAnonima: opciones?.esAnonima ?? false, fechaPostulacion: nueva.fechaPostulacion,
            personaColaboradora: { id: personaNueva.id }, perfil: { id: perfil.id, proyecto: { id: proyecto.id } },
        });
        expect(nueva.perfil.postulaciones).toContain(nueva);
        expect(nueva.personaColaboradora.postulaciones).toContain(nueva);
        expect(postulaciones.save).toHaveBeenCalledTimes(1);
        expect(modeloPostulaciones.documentos.size).toBe(4);
        expect(modeloProyectos.updateOne).not.toHaveBeenCalled();
        expect(personaNueva).not.toHaveProperty("colaboraciones");
    });

    test('no guarda una postulación sin coincidencias requeridas', async () => {
        personaNueva.habilidades = [];
        await expect(service.postular(personaNueva.id, proyecto.id, perfil.id)).rejects.toThrow(ConflictError);
        expect(postulaciones.save).not.toHaveBeenCalled();
        expect(modeloPostulaciones.documentos.size).toBe(3);
    });

    test('permite crear una pendiente cuando el cupo de aceptaciones está completo', async () => {
        await service.aceptar(colectivo.id, primera.id);

        const nueva = await service.postular(personaNueva.id, proyecto.id, perfil.id);
        expect((await postulaciones.findById(nueva.id)).estado).toBe(EstadoPostulacion.PENDIENTE);
    });

    test('la postulación creada aparece en el colectivo y puede aceptarse después de recuperarla', async () => {
        const nueva = await service.postular(personaNueva.id, proyecto.id, perfil.id);
        expect((await service.listarPorColectivo(colectivo.id)).map(p => p.id)).toContain(nueva.id);

        await service.aceptar(colectivo.id, nueva.id);
        expect((await postulaciones.findById(nueva.id)).estado).toBe(EstadoPostulacion.ACEPTADA);
    });

    test.each([
        ['deshabilitada', p => { p.busquedaAbierta = false; }],
        ['vencida', p => { p.busquedaAbiertaHasta = new Date('2020-01-01'); }],
        ['proyecto cerrado', p => { p.cerrar(); }],
    ])('no guarda una postulación con búsqueda %s', async (_caso, configurar) => {
        configurar(proyecto);
        await proyectos.save(proyecto);

        await expect(service.postular(personaNueva.id, proyecto.id, perfil.id)).rejects.toThrow(ConflictError);
        expect(postulaciones.save).not.toHaveBeenCalled();
        expect(modeloPostulaciones.documentos.size).toBe(3);
    });

    test.each([
        ['persona', ColaboradorNotFoundError], ['proyecto', ProyectoNotFoundError], ['perfil', PerfilNotFoundError],
    ])('informa %s inexistente sin guardar la postulación', async (recurso, ErrorEsperado) => {
        await expect(service.postular(
            recurso === 'persona' ? 'inexistente' : personaNueva.id,
            recurso === 'proyecto' ? 'inexistente' : proyecto.id,
            recurso === 'perfil' ? 'inexistente' : perfil.id,
        )).rejects.toThrow(ErrorEsperado);
        expect(postulaciones.save).not.toHaveBeenCalled();
    });

    test('no permite postularse a un perfil que pertenece a otro proyecto', async () => {
        await expect(service.postular(personaNueva.id, proyecto.id, ajena.perfil.id)).rejects.toThrow(PerfilNotFoundError);
        expect(postulaciones.save).not.toHaveBeenCalled();
    });

    test('propaga el fallo de guardado sin crear un documento nuevo', async () => {
        postulaciones.save.mockRejectedValueOnce(new Error('Mongo no disponible'));

        await expect(service.postular(personaNueva.id, proyecto.id, perfil.id)).rejects.toThrow('Mongo no disponible');
        expect(modeloPostulaciones.documentos.size).toBe(3);
    });

    test('lista solo las postulaciones de los proyectos del colectivo indicado', async () => {
        const recibidas = await service.listarPorColectivo(colectivo.id);

        expect(recibidas.map(p => p.id)).toEqual([primera.id, segunda.id]);
        expect(modeloProyectos.find).toHaveBeenCalledWith({ colectivoId: colectivo.id });
        expect((await service.listarPorColectivo(otroColectivo.id)).map(p => p.id)).toEqual([ajena.id]);
    });

    test.each([['colectivo', 'COLECTIVO'], ['persona', 'PERSONA_COLABORADORA']])('%s desanota de todos los perfiles y conserva otros estados, personas y proyectos', async (actor, origen) => {
        const otroPerfil = new Perfil({ ...perfil, id: undefined, limiteColaboraciones: 2 });
        const tercerPerfil = new Perfil({ ...perfil, id: undefined, limiteColaboraciones: null });
        proyecto.agregarPerfil(otroPerfil);
        proyecto.agregarPerfil(tercerPerfil);
        await proyectos.save(proyecto);
        const personaId = primera.personaColaboradora.id;
        const rechazada = await service.postular(personaId, proyecto.id, otroPerfil.id);
        await service.rechazar(colectivo.id, rechazada.id);
        const anonima = await service.postular(personaId, proyecto.id, otroPerfil.id, { esAnonima: true });
        const otraPersona = await service.postular(segunda.personaColaboradora.id, proyecto.id, otroPerfil.id);
        const pendiente = await service.postular(personaId, proyecto.id, tercerPerfil.id);
        await service.aceptar(colectivo.id, primera.id);
        await service.aceptar(colectivo.id, anonima.id);
        await service.aceptar(colectivo.id, otraPersona.id);
        const otroProyecto = new Proyecto({ ...proyecto, id: undefined, perfiles: [] });
        otroProyecto.agregarPerfil(new Perfil({ ...perfil, id: undefined, proyecto: otroProyecto }));
        await proyectos.save(otroProyecto);
        const enOtro = await service.postular(personaId, otroProyecto.id, otroProyecto.perfiles[0].id);
        await service.aceptar(colectivo.id, enOtro.id);
        const fechas = new Map([primera.id, anonima.id].map(id => [id, copiar(modeloPostulaciones.documentos.get(id))]));
        modeloProyectos.updateOne.mockClear();
        postulaciones.save.mockClear();

        const bajas = actor === 'colectivo'
            ? await service.desanotarDelProyecto(colectivo.id, proyecto.id, personaId)
            : await service.darseDeBajaDelProyecto(personaId, proyecto.id);

        expect(bajas.map(p => p.id)).toEqual([primera.id, anonima.id]);
        expect(bajas[0].fechaBaja).toEqual(bajas[1].fechaBaja);
        for (const baja of bajas) {
            const recuperada = await postulaciones.findById(baja.id);
            expect(recuperada).toMatchObject({ estado: 'BAJA', origenBaja: origen, fechaBaja: baja.fechaBaja });
            expect(recuperada.fechaRevision).toEqual(fechas.get(baja.id).fechaRevision);
            expect(recuperada.fechaPostulacion).toEqual(fechas.get(baja.id).fechaPostulacion);
        }
        expect(modeloPostulaciones.documentos.get(otraPersona.id).estado).toBe('ACEPTADA');
        expect(modeloPostulaciones.documentos.get(enOtro.id).estado).toBe('ACEPTADA');
        expect(modeloPostulaciones.documentos.get(pendiente.id).estado).toBe('PENDIENTE');
        expect(modeloPostulaciones.documentos.get(rechazada.id).estado).toBe('RECHAZADA');
        expect(await service.listarPorPersona(personaId, { estado: EstadoPostulacion.ACEPTADA })).toHaveLength(1);
        expect((await postulaciones.findById(segunda.id)).perfil.tieneCupoDisponible()).toBe(true);
        await service.aceptar(colectivo.id, segunda.id);
        expect(modeloPostulaciones.updateMany).toHaveBeenCalledTimes(1);
        expect(modeloProyectos.updateOne).not.toHaveBeenCalled();
    });

    test.each(['colectivo', 'persona'])('%s permite baja con proyecto cerrado y no modifica el historial al repetir', async actor => {
        await service.aceptar(colectivo.id, primera.id);
        proyecto.cerrar();
        await proyectos.save(proyecto);
        const darDeBaja = () => actor === 'colectivo'
            ? service.desanotarDelProyecto(colectivo.id, proyecto.id, primera.personaColaboradora.id)
            : service.darseDeBajaDelProyecto(primera.personaColaboradora.id, proyecto.id);
        await darDeBaja();
        const anterior = copiar(modeloPostulaciones.documentos.get(primera.id));

        await expect(darDeBaja()).rejects.toThrow(ConflictError);
        expect(modeloPostulaciones.documentos.get(primera.id)).toEqual(anterior);
        expect(modeloPostulaciones.updateMany).toHaveBeenCalledTimes(1);
        await expect(service.aceptar(colectivo.id, primera.id)).rejects.toThrow(ConflictError);
    });

    test.each([
        ['colectivo', ColectivoNotFoundError], ['proyecto', ProyectoNotFoundError], ['persona', ColaboradorNotFoundError],
    ])('la desanotación informa %s inexistente sin guardar', async (recurso, ErrorEsperado) => {
        await expect(service.desanotarDelProyecto(
            recurso === 'colectivo' ? 'inexistente' : colectivo.id,
            recurso === 'proyecto' ? 'inexistente' : proyecto.id,
            recurso === 'persona' ? 'inexistente' : primera.personaColaboradora.id,
        )).rejects.toThrow(ErrorEsperado);
        expect(modeloPostulaciones.updateMany).not.toHaveBeenCalled();
    });

    test('impide desanotar de un proyecto de otro colectivo', async () => {
        await service.aceptar(colectivo.id, primera.id);

        await expect(service.desanotarDelProyecto(otroColectivo.id, proyecto.id, primera.personaColaboradora.id)).rejects.toThrow(ConflictError);
        expect(modeloPostulaciones.updateMany).not.toHaveBeenCalled();
        expect(modeloPostulaciones.documentos.get(primera.id).estado).toBe('ACEPTADA');
    });

    test.each(['colectivo', 'persona'])('%s sin aceptadas informa conflicto y propaga un fallo de escritura', async actor => {
        const darDeBaja = personaId => actor === 'colectivo'
            ? service.desanotarDelProyecto(colectivo.id, proyecto.id, personaId)
            : service.darseDeBajaDelProyecto(personaId, proyecto.id);
        await expect(darDeBaja(personaNueva.id)).rejects.toThrow(ConflictError);
        await service.aceptar(colectivo.id, primera.id);
        modeloPostulaciones.updateMany.mockRejectedValueOnce(new Error('Mongo no disponible'));

        await expect(darDeBaja(primera.personaColaboradora.id)).rejects.toThrow('Mongo no disponible');
        expect(modeloPostulaciones.documentos.get(primera.id)).toMatchObject({ estado: 'ACEPTADA', fechaBaja: null });
    });

    test.each([['persona', ColaboradorNotFoundError], ['proyecto', ProyectoNotFoundError]])('la baja propia informa %s inexistente sin consultar al colectivo ni guardar', async (recurso, ErrorEsperado) => {
        await expect(service.darseDeBajaDelProyecto(
            recurso === 'persona' ? 'inexistente' : primera.personaColaboradora.id,
            recurso === 'proyecto' ? 'inexistente' : proyecto.id,
        )).rejects.toThrow(ErrorEsperado);
        expect(colectivoService.obtenerColectivoPorId).not.toHaveBeenCalled();
        expect(modeloPostulaciones.updateMany).not.toHaveBeenCalled();
    });

    test('la baja propia conserva fecha y origen de una baja previa del colectivo', async () => {
        await service.aceptar(colectivo.id, primera.id);
        await service.desanotarDelProyecto(colectivo.id, proyecto.id, primera.personaColaboradora.id);
        const anterior = copiar(modeloPostulaciones.documentos.get(primera.id));

        await expect(service.darseDeBajaDelProyecto(primera.personaColaboradora.id, proyecto.id)).rejects.toThrow(ConflictError);
        expect(modeloPostulaciones.documentos.get(primera.id)).toEqual(anterior);
        expect(modeloPostulaciones.updateMany).toHaveBeenCalledTimes(1);
    });

    test('la bandeja propia incluye todos los estados y anónimas, y permite filtrar por estado sin incluir otras personas', async () => {
        const otroPerfil = new Perfil({ ...perfil, id: undefined, limiteColaboraciones: null });
        const tercerPerfil = new Perfil({ ...perfil, id: undefined, limiteColaboraciones: null });
        proyecto.agregarPerfil(otroPerfil);
        proyecto.agregarPerfil(tercerPerfil);
        await proyectos.save(proyecto);
        const personaId = primera.personaColaboradora.id;
        await service.aceptar(colectivo.id, primera.id);
        // En un mismo perfil solo se vuelve a postular después de un rechazo o una baja.
        const rechazada = await service.postular(personaId, proyecto.id, otroPerfil.id);
        await service.rechazar(colectivo.id, rechazada.id);
        const baja = await service.postular(personaId, proyecto.id, otroPerfil.id);
        await service.aceptar(colectivo.id, baja.id);
        await service.darDeBajaPostulacion(colectivo.id, baja.id);
        const anonima = await service.postular(personaId, proyecto.id, otroPerfil.id, { esAnonima: true });
        await service.aceptar(colectivo.id, anonima.id);
        const pendiente = await service.postular(personaId, proyecto.id, tercerPerfil.id);
        const deOtraPersona = await service.postular(segunda.personaColaboradora.id, proyecto.id, otroPerfil.id);
        await service.aceptar(colectivo.id, deOtraPersona.id);

        const participaciones = await service.listarPorPersona(personaId);

        expect(participaciones.map(p => p.id)).toEqual([primera.id, rechazada.id, baja.id, anonima.id, pendiente.id]);
        expect(participaciones.find(p => p.id === anonima.id).esAnonima).toBe(true);
        for (const estado of Object.values(EstadoPostulacion)) {
            const filtradas = await service.listarPorPersona(personaId, { estado });
            expect(filtradas.map(p => p.id)).toEqual(participaciones.filter(p => p.estado === estado).map(p => p.id));
        }
    });

    test('la bandeja propia devuelve vacío para una persona sin postulaciones y 404 si no existe', async () => {
        expect(await service.listarPorPersona(personaNueva.id)).toEqual([]);
        await expect(service.listarPorPersona('inexistente')).rejects.toThrow(ColaboradorNotFoundError);
    });

    test('devuelve una lista vacía para un colectivo existente sin proyectos', async () => {
        colectivos.set('sin-proyectos', colectivo);

        expect(await service.listarPorColectivo('sin-proyectos')).toEqual([]);
        expect(modeloPostulaciones.find).not.toHaveBeenCalled();
    });

    test('devuelve una lista vacía si sus proyectos no tienen postulaciones', async () => {
        modeloPostulaciones.documentos.clear();

        expect(await service.listarPorColectivo(colectivo.id)).toEqual([]);
    });

    test('acepta y conserva la decisión y su fecha en una lectura nueva', async () => {
        const aceptada = await service.aceptar(colectivo.id, primera.id);
        const recuperada = await postulaciones.findById(primera.id);

        expect(aceptada.estado).toBe(EstadoPostulacion.ACEPTADA);
        expect(recuperada.estado).toBe(EstadoPostulacion.ACEPTADA);
        expect(recuperada.fechaRevision).toEqual(aceptada.fechaRevision);
        expect(recuperada.fechaRevision).not.toBeNull();
        expect(recuperada.fechaPostulacion).toEqual(primera.fechaPostulacion);
        expect(postulaciones.save).toHaveBeenCalledTimes(1);
        expect(modeloPostulaciones.documentos.size).toBe(3);
    });

    test('rechaza y conserva la decisión y su fecha en el listado del colectivo', async () => {
        const rechazada = await service.rechazar(colectivo.id, primera.id);
        const recibidas = await service.listarPorColectivo(colectivo.id);

        const recuperada = recibidas.find(p => p.id === primera.id);
        expect(recuperada.estado).toBe(EstadoPostulacion.RECHAZADA);
        expect(recuperada.fechaRevision).toEqual(rechazada.fechaRevision);
        expect(recuperada.fechaRevision).not.toBeNull();
        expect(postulaciones.save).toHaveBeenCalledTimes(1);
    });

    test('impide aceptar por encima del cupo usando las decisiones ya guardadas', async () => {
        await service.aceptar(colectivo.id, primera.id);
        postulaciones.save.mockClear();

        await expect(service.aceptar(colectivo.id, segunda.id)).rejects.toThrow(ConflictError);

        expect(postulaciones.save).not.toHaveBeenCalled();
        expect(modeloPostulaciones.documentos.get(segunda.id)).toMatchObject({ estado: EstadoPostulacion.PENDIENTE, fechaRevision: null });
    });

    test('permite rechazar otra pendiente aunque el cupo esté completo', async () => {
        await service.aceptar(colectivo.id, primera.id);
        const rechazada = await service.rechazar(colectivo.id, segunda.id);

        expect(rechazada.estado).toBe(EstadoPostulacion.RECHAZADA);
    });

    test('sin límite permite aceptar ambas postulaciones', async () => {
        perfil.actualizar({ limiteColaboraciones: null });
        await proyectos.save(proyecto);

        await service.aceptar(colectivo.id, primera.id);
        await service.aceptar(colectivo.id, segunda.id);

        const recibidas = await service.listarPorColectivo(colectivo.id);
        expect(recibidas.every(p => p.estado === EstadoPostulacion.ACEPTADA)).toBe(true);
    });

    test('las aceptaciones de otro proyecto no consumen el cupo de este perfil', async () => {
        await service.aceptar(colectivo.id, primera.id);

        expect((await service.aceptar(otroColectivo.id, ajena.id)).estado).toBe(EstadoPostulacion.ACEPTADA);
    });

    test.each(['aceptar', 'rechazar'])('impide %s una postulación de otro colectivo sin guardarla', async operacion => {
        await expect(service[operacion](otroColectivo.id, primera.id)).rejects.toThrow(ConflictError);
        expect(postulaciones.save).not.toHaveBeenCalled();
        expect(modeloPostulaciones.documentos.get(primera.id).estado).toBe(EstadoPostulacion.PENDIENTE);
    });

    test.each(['listarPorColectivo', 'aceptar', 'rechazar'])('informa colectivo inexistente al ejecutar %s', async operacion => {
        await expect(service[operacion]('inexistente', primera.id)).rejects.toThrow(ColectivoNotFoundError);
        expect(postulaciones.findById).not.toHaveBeenCalled();
        expect(postulaciones.save).not.toHaveBeenCalled();
    });

    test.each(['aceptar', 'rechazar'])('informa postulación inexistente al %s', async operacion => {
        await expect(service[operacion](colectivo.id, 'inexistente')).rejects.toThrow(PostulacionNotFoundError);
        expect(postulaciones.save).not.toHaveBeenCalled();
    });

    test.each([
        ['aceptar', 'aceptar'], ['aceptar', 'rechazar'], ['rechazar', 'aceptar'], ['rechazar', 'rechazar'],
    ])('impide revisar nuevamente con %s y luego %s', async (primeraOperacion, segundaOperacion) => {
        await service[primeraOperacion](colectivo.id, primera.id);
        const antes = copiar(modeloPostulaciones.documentos.get(primera.id));
        postulaciones.save.mockClear();

        await expect(service[segundaOperacion](colectivo.id, primera.id)).rejects.toThrow(ConflictError);
        expect(modeloPostulaciones.documentos.get(primera.id)).toEqual(antes);
        expect(postulaciones.save).not.toHaveBeenCalled();
    });

    test.each(['aceptar', 'rechazar'])('propaga un fallo al guardar %s y conserva el documento anterior', async operacion => {
        postulaciones.save.mockRejectedValueOnce(new Error('Mongo no disponible'));

        await expect(service[operacion](colectivo.id, primera.id)).rejects.toThrow('Mongo no disponible');
        expect(modeloPostulaciones.documentos.get(primera.id)).toMatchObject({ estado: EstadoPostulacion.PENDIENTE, fechaRevision: null });
    });
});

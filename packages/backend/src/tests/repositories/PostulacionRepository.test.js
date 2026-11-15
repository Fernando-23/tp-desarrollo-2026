import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { serialize, deserialize } from 'node:v8';
import { PostulacionRepository } from '../../repositories/PostulacionRepository.js';
import { PostulacionModel } from '../../models/PostulacionModel.js';
import { Postulacion } from '../../domain/Postulacion.js';
import { EstadoPostulacion } from '../../domain/enums/EstadoPostulacion.js';
import { OrigenBaja } from '../../domain/enums/OrigenBaja.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { ConflictError } from '../../domain/errors/ConflictError.js';
import { ColaboradorNotFoundError } from '../../domain/errors/ColaboradorErrors.js';
import { ProyectoNotFoundError } from '../../domain/errors/ProyectoErrors.js';
import { PerfilNotFoundError } from '../../domain/errors/PerfilErrors.js';
import { PostulacionMapper } from '../../mappers/PostulacionMapper.js';

const copiar = valor => deserialize(serialize(valor));
const coincide = (doc, filtro) => Object.entries(filtro).every(([campo, valor]) => {
    if (campo === '$or') return valor.some(opcion => coincide(doc, opcion));
    if (valor && typeof valor === 'object' && '$in' in valor) return valor.$in.includes(doc[campo]);
    return doc[campo] === valor;
});

describe('PostulacionRepository', () => {
    let documentos, model, personas, proyectos, colaboradorRepository, proyectoRepository, proyecto, perfil, persona, otraPersona;

    const crearRepositorio = () => new PostulacionRepository(colaboradorRepository, proyectoRepository, model);

    beforeEach(() => {
        documentos = new Map();
        model = {
            updateOne: jest.fn(async ({ _id }, { $set }) => {
                const doc = new PostulacionModel({ _id, ...$set });
                await doc.validate();
                documentos.set(_id, copiar(doc.toObject()));
            }),
            updateMany: jest.fn(async (filtro, { $set }) => {
                const coincidentes = [...documentos.values()].filter(doc => coincide(doc, filtro));
                const cambios = await Promise.all(coincidentes.map(async anterior => {
                    const doc = new PostulacionModel({ ...anterior, ...$set });
                    await doc.validate();
                    return copiar(doc.toObject());
                }));
                for (const doc of cambios) documentos.set(doc._id, doc);
                return { matchedCount: cambios.length, modifiedCount: cambios.length };
            }),
            findById: jest.fn(id => ({ lean: async () => copiar(documentos.get(id) ?? null) })),
            find: jest.fn(filtro => ({ lean: async () => copiar([...documentos.values()].filter(doc => coincide(doc, filtro))) })),
        };
        const habilidad = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        persona = new PersonaColaboradora({ id: 'persona-1', nombreFantasia: 'Ana', habilidades: [habilidad] });
        otraPersona = new PersonaColaboradora({ id: 'persona-2', nombreFantasia: 'Beto', habilidades: [habilidad] });
        personas = new Map([[persona.id, persona], [otraPersona.id, otraPersona]]);
        proyecto = new Proyecto({
            id: 'proyecto-1', titulo: 'Proyecto', descripcion: 'Prueba de postulaciones',
            colectivo: new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) }),
            fechaLimite: new Date(Date.now() + 86400000),
            enlaceSistemaEnFuncionamiento: 'https://example.com', enlaceCodigoFuente: 'https://github.com/example/repo',
        });
        perfil = new Perfil({
            id: 'perfil-1', nombre: 'Frontend', descripcion: 'Desarrollo de interfaces', proyecto,
            unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'],
            limiteColaboraciones: 1,
            habilidadesRequeridas: [new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' })],
        });
        proyecto.agregarPerfil(perfil);
        proyectos = new Map([[proyecto.id, proyecto]]);
        colaboradorRepository = { findById: jest.fn(async id => {
            const original = personas.get(id);
            return original ? new PersonaColaboradora({ ...original }) : null;
        }) };
        proyectoRepository = { findById: jest.fn(async id => {
            const original = proyectos.get(id);
            if (!original) return null;
            const recuperado = Proyecto.reconstruir({ ...original });
            for (const datos of original.perfiles) recuperado.agregarPerfil(new Perfil({ ...datos, proyecto: recuperado }));
            return recuperado;
        }) };
    });

    test('guarda referencias y campos explícitos sin duplicar entidades ni arrays inversos', async () => {
        const postulacion = perfil.postular(persona, { esAnonima: true });
        await crearRepositorio().save(postulacion);

        expect(documentos.get(postulacion.id)).toEqual({
            _id: postulacion.id, personaColaboradoraId: persona.id, proyectoId: proyecto.id, perfilId: perfil.id,
            fechaPostulacion: postulacion.fechaPostulacion, fechaRevision: null,
            estado: EstadoPostulacion.PENDIENTE, esAnonima: true, fechaBaja: null, origenBaja: null,
        });
        expect(model.updateOne).toHaveBeenCalledWith(expect.anything(), expect.anything(), { upsert: true, runValidators: true });
    });

    test('reconstruye datos y contactos vigentes sin guardar una copia en la postulación aceptada', async () => {
        persona.mediosDeContacto = PersonaColaboradora.crearMediosDeContacto([{ tipo: 'EMAIL', valor: 'anterior@example.com' }]);
        const postulacion = perfil.postular(persona, { esAnonima: true }).aceptar();
        await crearRepositorio().save(postulacion);
        const documentoAnterior = copiar(documentos.get(postulacion.id));
        persona.actualizarDatos({ nombreFantasia: 'Nombre actualizado' });
        persona.mediosDeContacto = PersonaColaboradora.crearMediosDeContacto([{ tipo: 'EMAIL', valor: 'actual@example.com' }]);

        const recuperada = await crearRepositorio().findById(postulacion.id);
        const dto = PostulacionMapper.toColectivoDto(recuperada);

        expect(dto.personaId).toBe(persona.id);
        expect(dto.personaColaboradora.nombreFantasia).toBe('Nombre actualizado');
        expect(dto.personaColaboradora.mediosDeContacto.map(m => m.valor)).toEqual(['actual@example.com']);
        expect(documentos.get(postulacion.id)).toEqual(documentoAnterior);
        expect(documentoAnterior).not.toHaveProperty('personaColaboradora');
        expect(JSON.stringify(dto)).not.toContain('anterior@example.com');
    });

    test('recupera identidad, fechas y anonimato aunque la búsqueda y el proyecto estén cerrados', async () => {
        const postulacion = perfil.postular(persona, { esAnonima: true });
        postulacion.fechaPostulacion = new Date('2026-01-01');
        await crearRepositorio().save(postulacion);
        proyecto.busquedaAbierta = false;
        proyecto.busquedaAbiertaHasta = new Date('2020-01-01');
        proyecto.cerrar();

        const recuperada = await crearRepositorio().findById(postulacion.id);
        expect(recuperada).toBeInstanceOf(Postulacion);
        expect(recuperada.id).toBe(postulacion.id);
        expect(recuperada.fechaPostulacion).toEqual(postulacion.fechaPostulacion);
        expect(recuperada.esAnonima).toBe(true);
        expect(recuperada.perfil.proyecto.estaBusquedaAbierta()).toBe(false);
        expect(recuperada.perfil.postulaciones[0]).toBe(recuperada);
        expect(recuperada.personaColaboradora.postulaciones[0]).toBe(recuperada);
    });

    test('guarda aceptación y revisión sobre el mismo documento y conserva el cupo al recuperar por ID', async () => {
        const primera = perfil.postular(persona);
        const segunda = perfil.postular(otraPersona);
        await crearRepositorio().save(primera);
        await crearRepositorio().save(segunda);
        const aceptada = await crearRepositorio().findById(primera.id);
        aceptada.aceptar();
        await crearRepositorio().save(aceptada);

        const pendiente = await crearRepositorio().findById(segunda.id);
        expect(documentos.size).toBe(2);
        expect(documentos.get(primera.id).fechaRevision).toEqual(aceptada.fechaRevision);
        expect(pendiente.perfil.postulaciones).toHaveLength(2);
        expect(pendiente.perfil.tieneCupoDisponible()).toBe(false);
        expect(() => pendiente.aceptar()).toThrow(ConflictError);
        expect(pendiente.estado).toBe(EstadoPostulacion.PENDIENTE);
        expect(pendiente.fechaRevision).toBeNull();
        expect(documentos.get(segunda.id).estado).toBe(EstadoPostulacion.PENDIENTE);
    });

    test('persiste rechazo y recupera su fecha sin reiniciar el estado', async () => {
        const postulacion = perfil.postular(persona);
        postulacion.rechazar();
        await crearRepositorio().save(postulacion);

        const recuperada = await crearRepositorio().findById(postulacion.id);
        expect(recuperada.estado).toBe(EstadoPostulacion.RECHAZADA);
        expect(recuperada.fechaRevision).toEqual(postulacion.fechaRevision);
        expect(recuperada.fechaPostulacion).toEqual(postulacion.fechaPostulacion);
        expect(() => recuperada.aceptar()).toThrow(ConflictError);
    });

    test('la consulta por persona carga también las aceptadas de otras personas al mismo perfil', async () => {
        const pendiente = perfil.postular(persona);
        const aceptada = perfil.postular(otraPersona);
        aceptada.aceptar();
        await crearRepositorio().save(pendiente);
        await crearRepositorio().save(aceptada);

        const propias = await crearRepositorio().findByPersonaId(persona.id);
        expect(propias.map(p => p.id)).toEqual([pendiente.id]);
        expect(propias[0].perfil.postulaciones).toHaveLength(2);
        expect(() => propias[0].aceptar()).toThrow(ConflictError);
    });

    test('reconstruye perfiles y personas compartidos sin duplicar postulaciones entre lecturas', async () => {
        const otroPerfil = new Perfil({ ...perfil, id: 'perfil-2', limiteColaboraciones: 2 });
        proyecto.agregarPerfil(otroPerfil);
        const postulaciones = [perfil.postular(persona), perfil.postular(otraPersona), otroPerfil.postular(persona)];
        for (const postulacion of postulaciones) await crearRepositorio().save(postulacion);

        for (let lectura = 0; lectura < 2; lectura++) {
            const recuperadas = await crearRepositorio().findByProyectoIds([proyecto.id]);
            const [primera, segunda, tercera] = recuperadas;
            expect(primera.perfil).toBe(segunda.perfil);
            expect(primera.perfil.proyecto).toBe(tercera.perfil.proyecto);
            expect(primera.personaColaboradora).toBe(tercera.personaColaboradora);
            expect(primera.perfil.postulaciones).toHaveLength(2);
            expect(tercera.perfil.postulaciones).toHaveLength(1);
            expect(primera.personaColaboradora.postulaciones).toHaveLength(2);
        }
    });

    test('filtra por proyecto y perfil sin mezclar otros perfiles con el mismo ID en otro proyecto', async () => {
        const otroProyecto = Proyecto.reconstruir({ ...proyecto, id: 'proyecto-2' });
        const otroPerfil = new Perfil({ ...perfil, proyecto: otroProyecto });
        otroProyecto.agregarPerfil(otroPerfil);
        proyectos.set(otroProyecto.id, otroProyecto);
        const primera = perfil.postular(persona);
        const segunda = otroPerfil.postular(otraPersona);
        await crearRepositorio().save(primera);
        await crearRepositorio().save(segunda);

        expect((await crearRepositorio().findByPerfil(proyecto.id, perfil.id)).map(p => p.id)).toEqual([primera.id]);
        expect((await crearRepositorio().findByProyectoIds([otroProyecto.id])).map(p => p.id)).toEqual([segunda.id]);
        expect(await crearRepositorio().findByProyectoIds([])).toEqual([]);
    });

    test('devuelve null o listas vacías cuando no hay postulaciones', async () => {
        expect(await crearRepositorio().findById('inexistente')).toBeNull();
        expect(await crearRepositorio().findByPersonaId(persona.id)).toEqual([]);
        expect(await crearRepositorio().findByPerfil(proyecto.id, perfil.id)).toEqual([]);
        expect(await crearRepositorio().findByProyectoIds([proyecto.id])).toEqual([]);
    });

    test.each([
        ['persona', ColaboradorNotFoundError], ['proyecto', ProyectoNotFoundError], ['perfil', PerfilNotFoundError],
    ])('informa una referencia inexistente: %s', async (referencia, ErrorEsperado) => {
        const postulacion = perfil.postular(persona);
        await crearRepositorio().save(postulacion);
        if (referencia === 'persona') personas.delete(persona.id);
        if (referencia === 'proyecto') proyectos.delete(proyecto.id);
        if (referencia === 'perfil') proyecto.perfiles = [];

        await expect(crearRepositorio().findById(postulacion.id)).rejects.toThrow(ErrorEsperado);
    });

    test.each([
        { estado: 'OTRO' }, { origenBaja: 'OTRO' }, { fechaPostulacion: 'fecha-inválida' },
    ])('el modelo rechaza datos inválidos antes de guardarlos: %p', async campos => {
        const postulacion = perfil.postular(persona);
        Object.assign(postulacion, campos);

        await expect(crearRepositorio().save(postulacion)).rejects.toThrow();
        expect(documentos.size).toBe(0);
    });

    test('conserva los campos de baja al reconstruir el historial', async () => {
        const postulacion = new Postulacion({
            personaColaboradora: persona, perfil, estado: EstadoPostulacion.BAJA,
            fechaPostulacion: new Date('2026-01-01'), fechaRevision: new Date('2026-01-02'),
            fechaBaja: new Date('2026-01-03'), origenBaja: OrigenBaja.COLECTIVO,
        });
        await crearRepositorio().save(postulacion);

        const recuperada = await crearRepositorio().findById(postulacion.id);
        expect(recuperada.estado).toBe(EstadoPostulacion.BAJA);
        expect(recuperada.fechaBaja).toEqual(postulacion.fechaBaja);
        expect(recuperada.origenBaja).toBe(OrigenBaja.COLECTIVO);
    });

    test('consulta aceptadas por persona/proyecto y actualiza todos sus perfiles sin reescribir fechas previas', async () => {
        const otroPerfil = new Perfil({ ...perfil, id: 'perfil-2', limiteColaboraciones: null });
        const tercerPerfil = new Perfil({ ...perfil, id: 'perfil-3', limiteColaboraciones: null });
        proyecto.agregarPerfil(otroPerfil);
        proyecto.agregarPerfil(tercerPerfil);
        const primera = perfil.postular(persona).aceptar();
        const segunda = otroPerfil.postular(persona, { esAnonima: true }).aceptar();
        const pendiente = tercerPerfil.postular(persona);
        const ajena = otroPerfil.postular(otraPersona).aceptar();
        const repo = crearRepositorio();
        for (const p of [primera, segunda, pendiente, ajena]) await repo.save(p);
        const fecha = new Date();
        const aceptadas = await repo.findAceptadasPorPersonaYProyecto(persona.id, proyecto.id);
        for (const p of aceptadas) p.darDeBaja(OrigenBaja.COLECTIVO, fecha);

        await repo.guardarBajas(aceptadas);

        expect(model.find).toHaveBeenCalledWith({ personaColaboradoraId: persona.id, proyectoId: proyecto.id, estado: 'ACEPTADA' });
        expect(model.updateMany).toHaveBeenCalledWith({
            _id: { $in: [primera.id, segunda.id] }, personaColaboradoraId: persona.id, proyectoId: proyecto.id, estado: 'ACEPTADA',
        }, { $set: { estado: 'BAJA', fechaBaja: fecha, origenBaja: 'COLECTIVO' } }, { runValidators: true });
        expect(documentos.size).toBe(4);
        for (const p of [primera, segunda]) {
            const nuevaLectura = await crearRepositorio().findById(p.id);
            expect(nuevaLectura).toMatchObject({ estado: 'BAJA', fechaBaja: fecha, origenBaja: 'COLECTIVO' });
            expect(nuevaLectura.fechaRevision).toEqual(p.fechaRevision);
        }
        expect(documentos.get(pendiente.id).estado).toBe('PENDIENTE');
        expect(documentos.get(ajena.id).estado).toBe('ACEPTADA');
        expect(await repo.findAceptadasPorPersonaYProyecto(persona.id, proyecto.id)).toEqual([]);
    });

    test('no sobrescribe una decisión modificada después de la lectura y responde conflicto', async () => {
        const p = perfil.postular(persona).aceptar();
        const repo = crearRepositorio();
        await repo.save(p);
        const [recuperada] = await repo.findAceptadasPorPersonaYProyecto(persona.id, proyecto.id);
        recuperada.darDeBaja(OrigenBaja.COLECTIVO);
        documentos.get(p.id).estado = EstadoPostulacion.BAJA;
        documentos.get(p.id).origenBaja = OrigenBaja.PERSONA_COLABORADORA;
        const fechaAnterior = documentos.get(p.id).fechaBaja = new Date('2026-01-01');

        await expect(repo.guardarBajas([recuperada])).rejects.toThrow(ConflictError);

        expect(documentos.get(p.id)).toMatchObject({ estado: 'BAJA', origenBaja: 'PERSONA_COLABORADORA', fechaBaja: fechaAnterior });
        expect(documentos.size).toBe(1);
    });

    test('no ejecuta escritura para un conjunto de bajas vacío', async () => {
        expect(await crearRepositorio().guardarBajas([])).toEqual([]);
        expect(model.updateMany).not.toHaveBeenCalled();
    });

    test('propaga un fallo de guardado sin confirmar ni crear documentos', async () => {
        model.updateOne.mockRejectedValueOnce(new Error('Mongo no disponible'));

        await expect(crearRepositorio().save(perfil.postular(persona))).rejects.toThrow('Mongo no disponible');
        expect(documentos.size).toBe(0);
    });
});

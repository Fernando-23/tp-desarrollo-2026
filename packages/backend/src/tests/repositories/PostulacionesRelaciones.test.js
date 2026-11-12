import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { serialize, deserialize } from 'node:v8';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { PerfilRepository } from '../../repositories/PerfilRepository.js';
import { ColaboradorRepository } from '../../repositories/ColaboradorRepository.js';
import { PostulacionRepository } from '../../repositories/PostulacionRepository.js';
import { ProyectoModel } from '../../models/ProyectoModel.js';
import { ColaboradorModel } from '../../models/ColaboradorModel.js';
import { PostulacionModel } from '../../models/PostulacionModel.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { Hito } from '../../domain/Hito.js';
import { EstadoPostulacion } from '../../domain/enums/EstadoPostulacion.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { PerfilService } from '../../services/PerfilService.js';
import { ProyectoDTO } from '../../dto/ProyectoDTO.js';
import { PerfilDTO } from '../../dto/PerfilDTO.js';
import { ConflictError } from '../../domain/errors/ConflictError.js';

const copiar = valor => deserialize(serialize(valor));
const coincide = (doc, filtro) => Object.entries(filtro).every(([campo, valor]) => {
    if (campo === '$or') return valor.some(opcion => coincide(doc, opcion));
    if (valor && typeof valor === 'object' && '$in' in valor) return valor.$in.includes(doc[campo]);
    if (valor && typeof valor === 'object' && '$all' in valor) return valor.$all.every(elemento => doc[campo].includes(elemento));
    return doc[campo] === valor;
});

const modeloAislado = Modelo => {
    const documentos = new Map();
    return {
        documentos,
        async updateOne({ _id }, { $set }) {
            const doc = new Modelo({ _id, ...$set });
            await doc.validate();
            documentos.set(_id, copiar(doc.toObject()));
        },
        findById: jest.fn(id => ({ lean: async () => copiar(documentos.get(id) ?? null) })),
        find: jest.fn(filtro => ({ lean: async () => copiar([...documentos.values()].filter(doc => coincide(doc, filtro ?? {}))) })),
    };
};

describe('Carga explícita de postulaciones con repositorios independientes', () => {
    let modeloProyectos, modeloPersonas, modeloPostulaciones, colectivo, habilidad, proyecto, perfil, persona, pendiente, aceptada;

    const crearRepositorios = () => {
        const habilidades = { buscarPorCodigo: async codigo => codigo === habilidad.codigo ? habilidad : null };
        const proyectos = new ProyectoRepository({ findById: async () => colectivo }, habilidades, modeloProyectos);
        const personas = new ColaboradorRepository(habilidades, modeloPersonas);
        const postulaciones = new PostulacionRepository(personas, proyectos, modeloPostulaciones);
        return { proyectos, personas, postulaciones, perfiles: new PerfilRepository(proyectos) };
    };

    beforeEach(async () => {
        modeloProyectos = modeloAislado(ProyectoModel);
        modeloPersonas = modeloAislado(ColaboradorModel);
        modeloPostulaciones = modeloAislado(PostulacionModel);
        colectivo = new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        habilidad = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        proyecto = new Proyecto({
            titulo: 'Proyecto', descripcion: 'Prueba de relaciones', colectivo,
            fechaLimite: new Date(Date.now() + 86400000), busquedaAbiertaHasta: new Date('2030-06-01'),
            enlaceSistemaEnFuncionamiento: 'https://example.com', enlaceCodigoFuente: 'https://github.com/example/repo',
        });
        perfil = new Perfil({
            nombre: 'Frontend', descripcion: 'Desarrollo de interfaces', proyecto, limiteColaboraciones: 1,
            unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'],
            habilidadesRequeridas: [habilidad],
        });
        proyecto.agregarPerfil(perfil);
        proyecto.agregarHito(new Hito({ proyecto, descripcion: 'Primera entrega', porcentajeConcrecion: 25 }));
        persona = new PersonaColaboradora({
            nombreFantasia: 'Ana', habilidades: [habilidad], aceptaMensajeriaInterna: true,
            cuentas: [{ tipo: 'GITHUB', nombreUsuario: 'ana-dev' }],
            mediosDeContacto: [{ id: 'medio-1', tipo: 'EMAIL', valor: 'ana@example.com' }],
        });
        const otraPersona = new PersonaColaboradora({ nombreFantasia: 'Beto', habilidades: [habilidad] });
        const repos = crearRepositorios();
        await repos.proyectos.save(proyecto);
        await repos.personas.save(persona);
        pendiente = perfil.postular(persona);
        aceptada = perfil.postular(otraPersona);
        aceptada.aceptar();
        // Cambiar habilidades después no elimina la participación ya aceptada.
        otraPersona.habilidades = [];
        await repos.personas.save(otraPersona);
        await repos.postulaciones.save(pendiente);
        await repos.postulaciones.save(aceptada);
    });

    test('carga las postulaciones del proyecto conservando configuración, cupo e hitos', async () => {
        const repos = crearRepositorios();
        const recuperado = await repos.proyectos.findById(proyecto.id);
        await repos.postulaciones.cargarEnProyectos([recuperado]);
        const perfilRecuperado = recuperado.obtenerPerfilPorId(perfil.id);

        expect(recuperado.busquedaAbierta).toBe(true);
        expect(recuperado.busquedaAbiertaHasta).toEqual(proyecto.busquedaAbiertaHasta);
        expect(recuperado.fechaLimite).toEqual(proyecto.fechaLimite);
        expect(recuperado.hitos[0].porcentajeConcrecion).toBe(25);
        expect(perfilRecuperado.postulaciones).toHaveLength(2);
        expect(perfilRecuperado.postulaciones.every(p => p.perfil === perfilRecuperado)).toBe(true);
        expect(perfilRecuperado.postulaciones[0].perfil.proyecto).toBe(recuperado);
        expect(perfilRecuperado.tieneCupoDisponible()).toBe(false);
        expect(() => perfilRecuperado.postulaciones.find(p => p.id === pendiente.id).aceptar()).toThrow(ConflictError);
    });

    test('consultas nuevas de proyecto y perfil derivan las participaciones de la colección de postulaciones', async () => {
        const repos = crearRepositorios();
        const service = new ProyectoService(repos.proyectos, null, null, null, repos.postulaciones);
        const perfiles = new PerfilService(repos.perfiles, service);
        const recuperado = await service.obtenerProyectoConPostulaciones(proyecto.id);
        const dto = new ProyectoDTO(recuperado);

        expect(recuperado.perfiles[0].postulaciones).toHaveLength(2);
        expect(dto).not.toHaveProperty('colaboraciones');
        expect(dto.perfiles[0].postulacionesAceptadas.map(p => p.id)).toEqual([aceptada.id]);
        expect(new ProyectoDTO((await service.obtenerTodosConPostulaciones())[0]).perfiles[0].postulacionesAceptadas).toEqual(dto.perfiles[0].postulacionesAceptadas);
        const perfilDto = new PerfilDTO(await perfiles.obtenerPerfilPorId({ proyectoId: proyecto.id, id: perfil.id }));
        expect(perfilDto.postulacionesAceptadas).toEqual(dto.perfiles[0].postulacionesAceptadas);
        expect((await perfiles.obtenerTodosPorProyecto({ proyectoId: proyecto.id }))[0].postulaciones).toHaveLength(2);
        expect(modeloProyectos.documentos.get(proyecto.id).perfiles[0]).not.toHaveProperty('postulaciones');
    });

    test('consultar un proyecto tras eliminar un perfil omite sus participaciones sin borrar el historial', async () => {
        const repos = crearRepositorios();
        const service = new ProyectoService(repos.proyectos, null, null, null, repos.postulaciones);
        await repos.perfiles.delete(proyecto.id, perfil.id);

        const recuperado = await service.obtenerProyectoConPostulaciones(proyecto.id);

        expect(new ProyectoDTO(recuperado).perfiles).toEqual([]);
        expect(modeloPostulaciones.documentos.size).toBe(2);
    });

    test('editar un perfil conserva sus postulaciones para la siguiente carga explícita', async () => {
        const repos = crearRepositorios();
        const recuperado = await repos.perfiles.findById(proyecto.id, perfil.id);
        await repos.postulaciones.cargarEnProyectos([recuperado.proyecto]);
        expect(recuperado.postulaciones).toHaveLength(2);
        recuperado.actualizar({ descripcion: 'Nueva descripción del perfil' });
        await repos.perfiles.save(recuperado);

        const nuevosRepos = crearRepositorios();
        const [actualizado] = await nuevosRepos.perfiles.findAllByProyectoId(proyecto.id);
        await nuevosRepos.postulaciones.cargarEnProyectos([actualizado.proyecto]);
        expect(actualizado.descripcion).toBe('Nueva descripción del perfil');
        expect(actualizado.postulaciones.map(p => p.id)).toEqual([pendiente.id, aceptada.id]);
        expect(actualizado.tieneCupoDisponible()).toBe(false);
    });

    test('carga el historial de la persona con el contexto de aceptadas del perfil', async () => {
        const repos = crearRepositorios();
        const recuperada = await repos.personas.findById(persona.id);
        await repos.postulaciones.cargarEnPersonas([recuperada]);

        expect(recuperada.postulaciones.map(p => p.id)).toEqual([pendiente.id]);
        expect(recuperada.postulaciones[0].personaColaboradora).toBe(recuperada);
        expect(recuperada.postulaciones[0].perfil.postulaciones).toHaveLength(2);
        expect(() => recuperada.postulaciones[0].aceptar()).toThrow(ConflictError);
        expect(recuperada.mediosDeContacto[0].id).toBe('medio-1');
        expect(recuperada.cuentas[0].nombreUsuario).toBe('ana-dev');
        expect(recuperada.aceptaMensajeriaInterna).toBe(true);
    });

    test('la carga de relaciones de listados comparte las instancias dentro de cada lectura', async () => {
        const repos = crearRepositorios();
        const [recuperado] = await repos.proyectos.findAll();
        await repos.postulaciones.cargarEnProyectos([recuperado]);
        expect(recuperado.perfiles[0].postulaciones).toHaveLength(2);

        const personas = await repos.personas.findAll();
        await repos.postulaciones.cargarEnPersonas(personas);
        expect(personas).toHaveLength(2);
        const primera = personas.find(p => p.id === persona.id);
        const segunda = personas.find(p => p.id === aceptada.personaColaboradora.id);
        expect(primera.postulaciones[0].perfil).toBe(segunda.postulaciones[0].perfil);
        expect(primera.postulaciones[0].personaColaboradora).toBe(primera);
        expect(segunda.postulaciones[0].personaColaboradora).toBe(segunda);

        const compatibles = await repos.personas.findConTodasLasHabilidades(['react']);
        await repos.postulaciones.cargarEnPersonas(compatibles);
        expect(compatibles.map(p => p.id)).toEqual([persona.id]);
        expect(compatibles[0].postulaciones[0].perfil.tieneCupoDisponible()).toBe(false);
    });

    test('guardar personas y proyectos no duplica ni elimina documentos de postulaciones', async () => {
        const antes = copiar([...modeloPostulaciones.documentos]);
        const repos = crearRepositorios();
        const recuperada = await repos.personas.findById(persona.id);
        recuperada.actualizarDatos({ presentacion: 'Presentación actualizada' });
        await repos.personas.save(recuperada);
        const recuperado = await repos.proyectos.findById(proyecto.id);
        recuperado.cerrar();
        await repos.proyectos.save(recuperado);

        expect([...modeloPostulaciones.documentos]).toEqual(antes);
        expect(modeloPersonas.documentos.get(persona.id)).not.toHaveProperty('postulaciones');
        expect(modeloProyectos.documentos.get(proyecto.id).perfiles[0]).not.toHaveProperty('postulaciones');
        const nuevosRepos = crearRepositorios();
        const actualizado = await nuevosRepos.proyectos.findById(proyecto.id);
        await nuevosRepos.postulaciones.cargarEnProyectos([actualizado]);
        expect(actualizado.estaCerrado()).toBe(true);
        expect(actualizado.hitos[0].porcentajeConcrecion).toBe(25);
        expect(actualizado.perfiles[0].postulaciones).toHaveLength(2);
    });

    test('recargar relaciones reemplaza las listas sin duplicar elementos', async () => {
        const repos = crearRepositorios();
        const recuperado = await repos.proyectos.findById(proyecto.id);
        const recuperada = await repos.personas.findById(persona.id);
        for (let lectura = 0; lectura < 2; lectura++) {
            await repos.postulaciones.cargarEnProyectos([recuperado]);
            await repos.postulaciones.cargarEnPersonas([recuperada]);
        }

        expect(recuperado.perfiles[0].postulaciones).toHaveLength(2);
        expect(recuperada.postulaciones).toHaveLength(1);
        expect(recuperada.postulaciones[0].personaColaboradora).toBe(recuperada);
    });

    test('recupera postulaciones mediante dependencias por constructor, sin configuración adicional', async () => {
        const repos = crearRepositorios();
        const porId = await repos.postulaciones.findById(pendiente.id);
        const porPersona = await repos.postulaciones.findByPersonaId(persona.id);

        expect(porId.perfil.postulaciones).toHaveLength(2);
        expect(porPersona[0].perfil.postulaciones).toHaveLength(2);
        expect(porId.perfil.postulaciones.find(p => p.id === aceptada.id).estado).toBe(EstadoPostulacion.ACEPTADA);
    });

    test('recupera listas vacías y cupo disponible si no hay postulaciones guardadas', async () => {
        modeloPostulaciones.documentos.clear();
        const repos = crearRepositorios();
        const recuperado = await repos.proyectos.findById(proyecto.id);
        const recuperada = await repos.personas.findById(persona.id);
        await repos.postulaciones.cargarEnProyectos([recuperado]);
        await repos.postulaciones.cargarEnPersonas([recuperada]);
        expect(recuperado.perfiles[0].tieneCupoDisponible()).toBe(true);
        expect(recuperada.postulaciones).toEqual([]);
        modeloProyectos.documentos.clear();
        modeloPersonas.documentos.clear();
        expect(await repos.proyectos.findAll()).toEqual([]);
        expect(await repos.personas.findAll()).toEqual([]);
    });

    test('las consultas de entidades básicas no consultan ni cargan postulaciones automáticamente', async () => {
        const repos = crearRepositorios();
        const recuperado = await repos.proyectos.findById(proyecto.id);
        const recuperada = await repos.personas.findById(persona.id);
        await repos.proyectos.findAll();
        await repos.personas.findAll();
        await repos.personas.findConTodasLasHabilidades(['react']);
        const perfilRecuperado = await repos.perfiles.findById(proyecto.id, perfil.id);

        expect(recuperado.perfiles[0].postulaciones).toEqual([]);
        expect(recuperada.postulaciones).toEqual([]);
        expect(perfilRecuperado.postulaciones).toEqual([]);
        expect(modeloPostulaciones.find).not.toHaveBeenCalled();
        expect(modeloPostulaciones.findById).not.toHaveBeenCalled();
    });
});

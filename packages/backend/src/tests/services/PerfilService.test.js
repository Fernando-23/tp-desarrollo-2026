import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { serialize, deserialize } from 'node:v8';

const copiar = dato => deserialize(serialize(dato));
import { PerfilService } from '../../services/PerfilService.js';
import { PerfilRepository } from '../../repositories/PerfilRepository.js';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { DomainError } from '../../domain/errors/DomainError.js';
import { PerfilNotFoundError } from '../../domain/errors/PerfilErrors.js';
import { ProyectoNotFoundError } from '../../domain/errors/ProyectoErrors.js';
import { HabilidadNotFoundError } from '../../domain/errors/HabilidadErrors.js';

const datosPerfil = {
    nombre: 'Frontend', descripcion: 'Desarrollo de interfaces',
    unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10,
    modalidadesColaboracion: ['GRATUITA'], habilidadesRequeridas: ['react'], habilidadesOpcionales: [],
};

describe('PerfilService con perfiles embebidos en proyectos', () => {
    let documentos, model, proyectos, proyectoService, service, proyecto, otroProyecto;

    beforeEach(async () => {
        documentos = new Map();
        model = {
            updateOne: jest.fn(async ({ _id }, { $set }) => {
                documentos.set(_id, copiar({ _id, ...$set }));
            }),
            findById: id => ({ lean: async () => copiar(documentos.get(id) ?? null) }),
        };
        const colectivo = new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        const habilidad = new Habilidad({ titulo: 'React', codigo: 'react', descripcion: 'Interfaces' });
        const habilidades = { buscarPorCodigo: async codigo => codigo === 'react' ? habilidad : null };
        proyectos = new ProyectoRepository({ findById: async () => colectivo }, habilidades, model);
        proyectoService = new ProyectoService(proyectos, { obtenerColectivoPorId: async () => colectivo }, habilidades, null,
            { cargarEnProyectos: async () => {} });
        const datosProyecto = {
            titulo: 'Proyecto', descripcion: 'Proyecto de prueba', colectivoId: colectivo.id,
            fechaLimite: new Date(Date.now() + 86400000),
            enlaceSistemaEnFuncionamiento: 'https://example.com', enlaceCodigoFuente: 'https://github.com/example/repo',
            busquedaAbierta: false, busquedaAbiertaHasta: new Date('2030-06-01T12:00:00.000Z'),
            perfiles: [{ ...datosPerfil, limiteColaboraciones: 2 }],
        };
        proyecto = await proyectoService.crearProyecto(datosProyecto);
        otroProyecto = await proyectoService.crearProyecto(datosProyecto);
        service = new PerfilService(new PerfilRepository(proyectos), proyectoService, habilidades, { existeParaPerfil: async () => false });
        model.updateOne.mockClear();
    });

    test('consulta los perfiles creados junto con el proyecto', async () => {
        const perfil = await service.obtenerPerfilPorId({ proyectoId: proyecto.id, id: proyecto.perfiles[0].id });
        expect(perfil.id).toBe(proyecto.perfiles[0].id);
        expect(perfil.proyecto.id).toBe(proyecto.id);
        expect((await service.obtenerTodosPorProyecto({ proyectoId: proyecto.id }))).toHaveLength(1);
        expect(perfil.limiteColaboraciones).toBe(2);
    });

    test('crea dentro del proyecto y recupera el perfil al reconstruir el repositorio', async () => {
        const perfil = await service.crearPerfil({ ...datosPerfil, proyectoId: proyecto.id, limiteColaboraciones: 3 });
        expect(documentos.get(proyecto.id).perfiles).toHaveLength(2);
        expect(model.updateOne).toHaveBeenCalledTimes(1);
        const repositorioNuevo = new PerfilRepository(proyectos);
        expect((await repositorioNuevo.findById(proyecto.id, perfil.id)).nombre).toBe(datosPerfil.nombre);
        expect((await repositorioNuevo.findById(proyecto.id, perfil.id)).limiteColaboraciones).toBe(3);
        expect((await proyectos.findById(proyecto.id)).perfiles[1].id).toBe(perfil.id);
    });

    test('actualiza un perfil preexistente manteniendo su id y los otros perfiles', async () => {
        const nuevo = await service.crearPerfil({ ...datosPerfil, proyectoId: proyecto.id });
        const original = documentos.get(proyecto.id);
        await service.actualizarPerfil({ proyectoId: proyecto.id, id: proyecto.perfiles[0].id, datos: { nombre: 'Perfil editado' } });
        const recuperado = await proyectos.findById(proyecto.id);
        expect(recuperado.perfiles[0].id).toBe(proyecto.perfiles[0].id);
        expect(recuperado.perfiles[0].nombre).toBe('Perfil editado');
        expect(recuperado.perfiles[1].id).toBe(nuevo.id);
        expect(recuperado.fechaAlta).toEqual(original.fechaAlta);
        expect(recuperado.estado).toBe(original.estado);
        expect(documentos.get(otroProyecto.id).perfiles[0].nombre).toBe(datosPerfil.nombre);
    });

    test('elimina solamente el perfil indicado y persiste el proyecto restante', async () => {
        const nuevo = await service.crearPerfil({ ...datosPerfil, proyectoId: proyecto.id });
        await service.eliminarPerfil({ proyectoId: proyecto.id, id: proyecto.perfiles[0].id });
        expect((await proyectos.findById(proyecto.id)).perfiles.map(p => p.id)).toEqual([nuevo.id]);
        await expect(service.obtenerPerfilPorId({ proyectoId: proyecto.id, id: proyecto.perfiles[0].id }))
            .rejects.toThrow(PerfilNotFoundError);
    });

    test('no consulta, modifica ni elimina un perfil desde otro proyecto', async () => {
        const referencia = { proyectoId: otroProyecto.id, id: proyecto.perfiles[0].id };
        await expect(service.obtenerPerfilPorId(referencia)).rejects.toThrow(PerfilNotFoundError);
        await expect(service.actualizarPerfil({ ...referencia, datos: { nombre: 'Cambio' } })).rejects.toThrow(PerfilNotFoundError);
        await expect(service.eliminarPerfil(referencia)).rejects.toThrow(PerfilNotFoundError);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('distingue el proyecto inexistente de un proyecto sin perfiles', async () => {
        await expect(service.obtenerTodosPorProyecto({ proyectoId: 'inexistente' })).rejects.toThrow(ProyectoNotFoundError);
        await expect(service.crearPerfil({ ...datosPerfil, proyectoId: 'inexistente' })).rejects.toThrow(ProyectoNotFoundError);
        await service.eliminarPerfil({ proyectoId: proyecto.id, id: proyecto.perfiles[0].id });
        expect(await service.obtenerTodosPorProyecto({ proyectoId: proyecto.id })).toEqual([]);
    });

    test('rechaza una actualización inválida antes de guardar cambios parciales', async () => {
        const antes = copiar(documentos.get(proyecto.id));
        await expect(service.actualizarPerfil({ proyectoId: proyecto.id, id: proyecto.perfiles[0].id,
            datos: { nombre: 'Cambio válido', cantidadHoras: 0 } })).rejects.toThrow(DomainError);
        expect(documentos.get(proyecto.id)).toEqual(antes);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('rechaza habilidades inexistentes sin alterar el documento', async () => {
        const antes = copiar(documentos.get(proyecto.id));
        await expect(service.crearPerfil({ ...datosPerfil, proyectoId: proyecto.id, habilidadesRequeridas: ['inexistente'] }))
            .rejects.toThrow(HabilidadNotFoundError);
        await expect(service.actualizarPerfil({ proyectoId: proyecto.id, id: proyecto.perfiles[0].id,
            datos: { habilidadesOpcionales: ['inexistente'] } })).rejects.toThrow(HabilidadNotFoundError);
        expect(documentos.get(proyecto.id)).toEqual(antes);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('propaga un fallo de persistencia y no confirma la creación', async () => {
        const antes = copiar(documentos.get(proyecto.id));
        model.updateOne.mockRejectedValueOnce(new Error('Mongo no disponible'));
        await expect(service.crearPerfil({ ...datosPerfil, proyectoId: proyecto.id })).rejects.toThrow('Mongo no disponible');
        expect(documentos.get(proyecto.id)).toEqual(antes);
    });

    test('permite recuperar y actualizar perfiles de proyectos cuya fecha ya venció', async () => {
        documentos.get(proyecto.id).fechaLimite = new Date('2020-01-01');
        await service.actualizarPerfil({ proyectoId: proyecto.id, id: proyecto.perfiles[0].id, datos: { cantidadHoras: 20 } });
        const recuperado = await proyectos.findById(proyecto.id);
        expect(recuperado.fechaLimite).toEqual(new Date('2020-01-01'));
        expect(recuperado.perfiles[0].cantidadHoras).toBe(20);
    });

    test('modifica, conserva y quita el límite sin perder la configuración de búsqueda', async () => {
        const referencia = { proyectoId: proyecto.id, id: proyecto.perfiles[0].id };
        await service.actualizarPerfil({ ...referencia, datos: { limiteColaboraciones: 4 } });
        expect((await proyectos.findById(proyecto.id)).perfiles[0].limiteColaboraciones).toBe(4);
        await service.actualizarPerfil({ ...referencia, datos: { nombre: 'Perfil modificado' } });
        expect((await proyectos.findById(proyecto.id)).perfiles[0].limiteColaboraciones).toBe(4);
        await service.actualizarPerfil({ ...referencia, datos: { limiteColaboraciones: null } });

        const recuperado = await proyectos.findById(proyecto.id);
        expect(recuperado.perfiles[0].limiteColaboraciones).toBeNull();
        expect(recuperado.busquedaAbierta).toBe(false);
        expect(recuperado.busquedaAbiertaHasta).toEqual(proyecto.busquedaAbiertaHasta);
    });

    test('rechaza límites inválidos sin guardar otros cambios', async () => {
        const antes = copiar(documentos.get(proyecto.id));
        await expect(service.actualizarPerfil({
            proyectoId: proyecto.id, id: proyecto.perfiles[0].id,
            datos: { nombre: 'Otro nombre', limiteColaboraciones: 0 },
        })).rejects.toThrow(DomainError);
        expect(documentos.get(proyecto.id)).toEqual(antes);
        expect(model.updateOne).not.toHaveBeenCalled();
    });
});

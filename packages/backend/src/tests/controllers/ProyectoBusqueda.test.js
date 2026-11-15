import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { serialize, deserialize } from 'node:v8';
import { ProyectoController } from '../../controllers/ProyectoController.js';
import { PerfilController } from '../../controllers/PerfilController.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { PerfilService } from '../../services/PerfilService.js';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { PerfilRepository } from '../../repositories/PerfilRepository.js';
import { ProyectoModel } from '../../models/ProyectoModel.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { generarSwagger } from '../../config/swagger.js';
import '../../docs/ProyectoDocs.js';
import '../../docs/PerfilDocs.js';

const copiar = dato => deserialize(serialize(dato));
const datosPerfil = {
    nombre: 'Frontend', descripcion: 'Desarrollo de interfaces',
    unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10,
    modalidadesColaboracion: ['GRATUITA'], habilidadesRequeridas: ['react'], habilidadesOpcionales: [],
};
const respuesta = () => {
    const res = { status: jest.fn().mockReturnThis(), location: jest.fn().mockReturnThis() };
    res.json = jest.fn(datos => {
        res.body = JSON.parse(JSON.stringify(datos));
        return res;
    });
    return res;
};

describe('Configuración de búsqueda: controllers, servicios y persistencia', () => {
    let documentos, model, proyectos, proyectoService, proyectoController, perfilController, datosProyecto;

    beforeEach(() => {
        documentos = new Map();
        model = {
            updateOne: jest.fn(async ({ _id }, { $set }) => {
                const existente = documentos.get(_id);
                const doc = new ProyectoModel({ ...existente, _id, ...$set });
                await doc.validate();
                documentos.set(_id, copiar(doc.toObject()));
                return { matchedCount: existente ? 1 : 0 };
            }),
            findById: id => ({ lean: async () => copiar(documentos.get(id) ?? null) }),
            find: () => ({ lean: async () => copiar([...documentos.values()]) }),
        };
        const colectivo = new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        const habilidad = new Habilidad({ titulo: 'React', codigo: 'react', descripcion: 'Interfaces' });
        const habilidades = { buscarPorCodigo: async () => habilidad };
        proyectos = new ProyectoRepository({ findById: async () => colectivo }, habilidades, model);
        proyectoService = new ProyectoService(proyectos, { obtenerColectivoPorId: async () => colectivo }, habilidades, null,
            { cargarEnProyectos: async () => {} });
        proyectoController = new ProyectoController(proyectoService);
        perfilController = new PerfilController(new PerfilService(new PerfilRepository(proyectos), proyectoService, habilidades));
        datosProyecto = {
            titulo: 'Proyecto', descripcion: 'Proyecto de prueba', colectivoId: colectivo.id,
            fechaLimite: new Date(Date.now() + 86400000).toISOString(),
            enlaceSistemaEnFuncionamiento: 'https://example.com', enlaceCodigoFuente: 'https://github.com/example/repo',
            perfiles: [datosPerfil],
        };
    });

    const crear = async (controller, datos) => {
        const res = respuesta();
        await controller.crear({ body: datos, usuario: sesionDe(colectivoSesion) }, res);
        return res;
    };

    // req.usuario lo completa el middleware de autenticación a partir del JWT.
    const sesionDe = actorId => ({ id: 'usuario-test', rol: 'COLECTIVO', actorId });
    let colectivoSesion;
    beforeEach(() => { colectivoSesion = datosProyecto.colectivoId; });

    const editar = async (controller, id, body, colectivoId) => {
        const res = respuesta();
        await controller.actualizar({ params: { id }, usuario: sesionDe(colectivoId), body }, res);
        return res;
    };

    test.each([
        {},
        { enlaceCodigoFuente: null, enlaceSistemaEnFuncionamiento: null },
        { enlaceCodigoFuente: 'https://example.org/codigo' },
        { enlaceSistemaEnFuncionamiento: 'https://example.org/sistema' },
    ])('crea y persiste sin perfiles con enlaces opcionales, y admite editar solo el título: %p', async enlaces => {
        const resto = { ...datosProyecto };
        delete resto.enlaceCodigoFuente;
        delete resto.enlaceSistemaEnFuncionamiento;
        const creado = await crear(proyectoController, { ...resto, perfiles: [], ...enlaces });
        expect(creado.status).toHaveBeenCalledWith(201);
        expect(creado.body).toMatchObject({
            colectivoId: datosProyecto.colectivoId, perfiles: [],
            enlaceCodigoFuente: enlaces.enlaceCodigoFuente ?? null,
            enlaceSistemaEnFuncionamiento: enlaces.enlaceSistemaEnFuncionamiento ?? null,
        });
        expect(documentos.get(creado.body.id)).toMatchObject({
            colectivoId: datosProyecto.colectivoId,
            enlaceCodigoFuente: enlaces.enlaceCodigoFuente ?? null,
            enlaceSistemaEnFuncionamiento: enlaces.enlaceSistemaEnFuncionamiento ?? null,
        });
        const consultado = respuesta();
        await proyectoController.obtenerPorId({ params: { id: creado.body.id } }, consultado);
        expect(consultado.body).toMatchObject({ hitos: [], porcentajeAvance: null, perfiles: [] });
        const editado = await editar(proyectoController, creado.body.id, { titulo: 'Título sin completar enlaces' }, datosProyecto.colectivoId);
        expect(editado.body.enlaceCodigoFuente).toBe(enlaces.enlaceCodigoFuente ?? null);
        expect(editado.body.enlaceSistemaEnFuncionamiento).toBe(enlaces.enlaceSistemaEnFuncionamiento ?? null);
        expect(model.updateOne).toHaveBeenLastCalledWith({ _id: creado.body.id }, { $set: { titulo: 'Título sin completar enlaces' } });
    });

    test.each(['', ' ', 'ftp://example.org', 'javascript:alert(1)', 'enlace inválido'])('el alta rechaza enlaces informados inválidos sin guardar: %p', async enlace => {
        await expect(crear(proyectoController, { ...datosProyecto, enlaceCodigoFuente: enlace })).rejects.toMatchObject({ statusCode: 400 });
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('el schema OpenAPI de alta permite omitir enlaces y la respuesta los declara nullable', () => {
        const doc = generarSwagger();
        const entrada = doc.components.schemas.Proyecto;
        expect(entrada.required).not.toContain('enlaceCodigoFuente');
        expect(entrada.required).not.toContain('enlaceSistemaEnFuncionamiento');
        expect(doc.components.schemas.ProyectoRespuesta.properties.enlaceCodigoFuente.nullable).toBe(true);
        expect(doc.paths['/api/proyectos'].post.responses['400']).toBeDefined();
        expect(doc.paths['/api/proyectos'].post.responses['404']).toBeDefined();
    });

    test('PATCH persiste solo los campos suministrados y conserva hitos, perfiles, propiedad, fechas y cierre', async () => {
        const creado = await crear(proyectoController, datosProyecto);
        const id = creado.body.id;
        documentos.get(id).hitos = [{ _id: 'hito-existente', fecha: new Date('2026-01-01'), descripcion: 'Primera entrega', porcentajeConcrecion: 40 }];
        await proyectoController.cerrar({ params: { id } }, respuesta());
        documentos.get(id).fechaLimite = new Date('2020-01-01');
        const anterior = copiar(documentos.get(id));
        model.updateOne.mockClear();
        const cambios = {
            titulo: 'Título actualizado', descripcion: 'Una descripción actualizada del proyecto',
            enlaceCodigoFuente: 'https://example.org/codigo', enlaceSistemaEnFuncionamiento: 'https://example.org/sistema',
        };
        const actualizado = await editar(proyectoController, id, { ...cambios, titulo: '  Título actualizado  ' }, datosProyecto.colectivoId);
        expect(actualizado.status).toHaveBeenCalledWith(200);
        expect(actualizado.body).toMatchObject({ ...cambios, estado: 'CERRADO', porcentajeAvance: 40 });
        expect(actualizado.body.hitos).toHaveLength(1);
        expect(model.updateOne).toHaveBeenCalledWith({ _id: id }, { $set: cambios });
        expect(documentos.get(id)).toEqual({ ...anterior, ...cambios });

        await editar(proyectoController, id, { descripcion: 'Solo cambia la descripción' }, datosProyecto.colectivoId);
        expect(model.updateOne).toHaveBeenLastCalledWith({ _id: id }, { $set: { descripcion: 'Solo cambia la descripción' } });
        const consultado = respuesta();
        await proyectoController.obtenerPorId({ params: { id } }, consultado);
        expect(consultado.body).toMatchObject({ ...cambios, descripcion: 'Solo cambia la descripción', porcentajeAvance: 40 });
    });

    test.each([
        {}, { titulo: ' ' }, { titulo: 'ab' }, { descripcion: 'Corta' }, { titulo: null },
        { enlaceCodigoFuente: 'javascript:alert(1)' }, { enlaceSistemaEnFuncionamiento: 'ftp://example.org' },
        { id: 'otro' }, { colectivoId: 'otro' }, { estado: 'CERRADO' }, { hitos: [] },
        { perfiles: [] }, { fechaLimite: '2030-01-01' }, { busquedaAbierta: false },
    ])('PATCH rechaza body vacío, inválido o fuera de alcance sin guardar: %p', async body => {
        const creado = await crear(proyectoController, datosProyecto);
        const anterior = copiar(documentos.get(creado.body.id));
        model.updateOne.mockClear();
        await expect(editar(proyectoController, creado.body.id, body, datosProyecto.colectivoId)).rejects.toMatchObject({ statusCode: 400 });
        expect(model.updateOne).not.toHaveBeenCalled();
        expect(documentos.get(creado.body.id)).toEqual(anterior);
    });

    test('POST toma el colectivo de la sesión y rechaza un colectivoId ajeno en el body', async () => {
        const sinColectivo = { ...datosProyecto };
        delete sinColectivo.colectivoId;
        const creado = await crear(proyectoController, sinColectivo);
        expect(creado.status).toHaveBeenCalledWith(201);
        expect(creado.body.colectivoId).toBe(datosProyecto.colectivoId);

        await expect(crear(proyectoController, { ...datosProyecto, colectivoId: '00000000-0000-4000-8000-000000000000' }))
            .rejects.toMatchObject({ statusCode: 403 });
    });

    test('PATCH solo lo permite al colectivo de la sesión y comprueba que exista el proyecto', async () => {
        const creado = await crear(proyectoController, datosProyecto);
        model.updateOne.mockClear();
        await expect(editar(proyectoController, creado.body.id, { titulo: 'Otro título' }, '00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ statusCode: 403 });
        await expect(editar(proyectoController, 'inexistente', { titulo: 'Otro título' }, datosProyecto.colectivoId)).rejects.toMatchObject({ statusCode: 404 });
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('devuelve nombre e ID del colectivo en alta, listado, detalle y cierre', async () => {
        const creado = await crear(proyectoController, datosProyecto);
        const colectivo = { colectivo: 'Colectivo', colectivoId: datosProyecto.colectivoId };
        expect(creado.body).toMatchObject(colectivo);

        const listado = respuesta();
        await proyectoController.obtenerTodos({}, listado);
        expect(listado.status).toHaveBeenCalledWith(200);
        expect(listado.body).toEqual([expect.objectContaining({ id: creado.body.id, ...colectivo })]);

        const detalle = respuesta();
        await proyectoController.obtenerPorId({ params: { id: creado.body.id } }, detalle);
        expect(detalle.body).toMatchObject(colectivo);

        const cerrado = respuesta();
        await proyectoController.cerrar({ params: { id: creado.body.id } }, cerrado);
        expect(cerrado.body).toMatchObject({ ...colectivo, estado: 'CERRADO' });
        expect(documentos.get(creado.body.id).colectivoId).toBe(datosProyecto.colectivoId);
    });

    test('el detalle expone hitos cronológicos sin ciclos y el porcentaje acumulado más reciente; el catálogo mantiene su contrato', async () => {
        const creado = await crear(proyectoController, datosProyecto);
        const documento = documentos.get(creado.body.id);
        documento.hitos = [
            { _id: 'reciente', fecha: new Date('2026-03-01'), descripcion: 'Reestimación', porcentajeConcrecion: 40 },
            { _id: 'inicial', fecha: new Date('2026-01-01'), descripcion: 'Primera entrega', porcentajeConcrecion: 80 },
            { _id: 'correccion', fecha: new Date('2026-03-01'), descripcion: 'Corrección de estimación', porcentajeConcrecion: 35 },
        ];
        const detalle = respuesta();
        await proyectoController.obtenerPorId({ params: { id: creado.body.id } }, detalle);

        expect(detalle.status).toHaveBeenCalledWith(200);
        expect(detalle.body.porcentajeAvance).toBe(35);
        expect(detalle.body.hitos).toEqual([
            { id: 'inicial', fecha: '2026-01-01T00:00:00.000Z', descripcion: 'Primera entrega', porcentajeConcrecion: 80 },
            { id: 'reciente', fecha: '2026-03-01T00:00:00.000Z', descripcion: 'Reestimación', porcentajeConcrecion: 40 },
            { id: 'correccion', fecha: '2026-03-01T00:00:00.000Z', descripcion: 'Corrección de estimación', porcentajeConcrecion: 35 },
        ]);
        expect(documento.hitos.map(hito => hito._id)).toEqual(['reciente', 'inicial', 'correccion']);

        const listado = respuesta();
        await proyectoController.obtenerTodos({}, listado);
        for (const proyecto of [creado.body, listado.body[0]]) {
            expect(proyecto).not.toHaveProperty('hitos');
            expect(proyecto).not.toHaveProperty('porcentajeAvance');
        }
    });

    test('el detalle diferencia ausencia de hitos y cero explícito sin hacer cien al cerrar', async () => {
        const creado = await crear(proyectoController, datosProyecto);
        const documento = documentos.get(creado.body.id);
        delete documento.hitos;
        const sinHitos = respuesta();
        const params = { id: creado.body.id };
        await proyectoController.obtenerPorId({ params }, sinHitos);
        expect(sinHitos.body).toMatchObject({ hitos: [], porcentajeAvance: null });

        documento.hitos = [{ _id: 'cero', fecha: new Date('2026-01-01'), descripcion: 'Inicio', porcentajeConcrecion: 0 }];
        await proyectoController.cerrar({ params }, respuesta());
        const cerrado = respuesta();
        await proyectoController.obtenerPorId({ params }, cerrado);
        expect(cerrado.body).toMatchObject({ estado: 'CERRADO', porcentajeAvance: 0 });
    });

    test('mantiene el error 404 al consultar un proyecto inexistente', async () => {
        await expect(proyectoController.obtenerPorId({ params: { id: 'inexistente' } }, respuesta()))
            .rejects.toMatchObject({ statusCode: 404 });
    });

    test('crea, guarda y consulta búsqueda deshabilitada, vencimiento y cupos independientes por perfil', async () => {
        const fecha = '2030-06-01T12:00:00.000Z';
        const creado = await crear(proyectoController, {
            ...datosProyecto, busquedaAbierta: false, busquedaAbiertaHasta: fecha,
            perfiles: [{ ...datosPerfil, limiteColaboraciones: 2 }, { ...datosPerfil, limiteColaboraciones: 5 }],
        });
        expect(creado.status).toHaveBeenCalledWith(201);
        const documento = documentos.get(creado.body.id);
        expect(documento.busquedaAbierta).toBe(false);
        expect(documento.busquedaAbiertaHasta).toEqual(new Date(fecha));
        expect(documento.perfiles.map(p => p.limiteColaboraciones)).toEqual([2, 5]);

        const consultado = respuesta();
        await proyectoController.obtenerPorId({ params: { id: creado.body.id } }, consultado);
        expect(consultado.body).toMatchObject({ busquedaAbierta: false, busquedaAbiertaHasta: fecha });
        expect(consultado.body.perfiles.map(p => p.limiteColaboraciones)).toEqual([2, 5]);
        expect((await proyectos.findById(creado.body.id)).estaBusquedaAbierta(new Date('2030-05-01'))).toBe(false);
    });

    test('resuelve campos omitidos en el alta y guarda explícitamente sus valores', async () => {
        const creado = await crear(proyectoController, datosProyecto);
        expect(creado.body).toMatchObject({ busquedaAbierta: true, busquedaAbiertaHasta: null });
        expect(creado.body.perfiles[0].limiteColaboraciones).toBeNull();
        expect(documentos.get(creado.body.id)).toMatchObject({ busquedaAbierta: true, busquedaAbiertaHasta: null });
        expect(documentos.get(creado.body.id).perfiles[0].limiteColaboraciones).toBeNull();
    });

    test('admite null como vencimiento sin confundirlo con fechaLimite', async () => {
        const sinVencimiento = await crear(proyectoController, { ...datosProyecto, busquedaAbiertaHasta: null });
        expect(sinVencimiento.body.busquedaAbiertaHasta).toBeNull();
        const recuperado = await proyectos.findById(sinVencimiento.body.id);
        expect(recuperado.fechaLimite).toEqual(new Date(datosProyecto.fechaLimite));
        expect(recuperado.estaBusquedaAbierta()).toBe(true);
    });

    test('rechaza crear un proyecto con la búsqueda ya vencida', async () => {
        await expect(crear(proyectoController, { ...datosProyecto, busquedaAbiertaHasta: '2020-01-01T00:00:00.000Z' }))
            .rejects.toMatchObject({ statusCode: 400 });
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test.each([
        { busquedaAbierta: 'false' }, { busquedaAbierta: null },
        { busquedaAbiertaHasta: false }, { busquedaAbiertaHasta: 0 },
        { busquedaAbiertaHasta: '' }, { busquedaAbiertaHasta: '2026-02-30T12:00:00.000Z' },
    ])('rechaza configuración HTTP inválida sin guardar: %p', async campos => {
        await expect(crear(proyectoController, { ...datosProyecto, ...campos })).rejects.toMatchObject({ statusCode: 400 });
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('normaliza una fecha con offset al devolver JSON', async () => {
        const creado = await crear(proyectoController, { ...datosProyecto, busquedaAbiertaHasta: '2030-06-01T09:00:00-03:00' });
        expect(creado.body.busquedaAbiertaHasta).toBe('2030-06-01T12:00:00.000Z');
    });

    test('crea un perfil individual y modifica, conserva y quita su límite por PATCH', async () => {
        const creado = await crear(proyectoController, datosProyecto);
        const params = { proyectoId: creado.body.id };
        const res = respuesta();
        await perfilController.crear({ params, body: { ...datosPerfil, limiteColaboraciones: 3 }, baseUrl: `/api/proyectos/${creado.body.id}/perfiles` }, res);
        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.body.limiteColaboraciones).toBe(3);
        params.perfilId = res.body.id;
        for (const [body, limite] of [
            [{ limiteColaboraciones: 4 }, 4], [{ nombre: 'Otro nombre' }, 4], [{ limiteColaboraciones: null }, null],
        ]) {
            const actualizado = respuesta();
            await perfilController.actualizar({ params, body }, actualizado);
            expect(actualizado.body.limiteColaboraciones).toBe(limite);
            const consultado = respuesta();
            await perfilController.obtenerPorId({ params }, consultado);
            expect(consultado.body.limiteColaboraciones).toBe(limite);
        }
    });

    test.each([0, -1, 1.5, '2', false])('rechaza límites inválidos en alta anidada, individual y PATCH: %p', async limiteColaboraciones => {
        const creado = await crear(proyectoController, datosProyecto);
        const params = { proyectoId: creado.body.id, perfilId: creado.body.perfiles[0].id };
        const antes = copiar(documentos.get(creado.body.id));
        await expect(crear(proyectoController, {
            ...datosProyecto, perfiles: [{ ...datosPerfil, limiteColaboraciones }],
        })).rejects.toMatchObject({ statusCode: 400 });
        await expect(perfilController.crear({ params, body: { ...datosPerfil, limiteColaboraciones } }, respuesta()))
            .rejects.toMatchObject({ statusCode: 400 });
        await expect(perfilController.actualizar({ params, body: { limiteColaboraciones } }, respuesta()))
            .rejects.toMatchObject({ statusCode: 400 });
        expect(documentos.get(creado.body.id)).toEqual(antes);
    });

    test('editar perfiles y cerrar el proyecto conserva la búsqueda, los límites y los hitos', async () => {
        const fecha = '2030-06-01T12:00:00.000Z';
        const creado = await crear(proyectoController, {
            ...datosProyecto, busquedaAbierta: false, busquedaAbiertaHasta: fecha,
            perfiles: [{ ...datosPerfil, limiteColaboraciones: 2 }],
        });
        const documento = documentos.get(creado.body.id);
        documento.hitos = [{ _id: 'hito-1', descripcion: 'Primera entrega', porcentajeConcrecion: 25, fecha: new Date() }];
        const params = { proyectoId: creado.body.id, perfilId: creado.body.perfiles[0].id };
        await perfilController.actualizar({ params, body: { nombre: 'Perfil editado' } }, respuesta());
        const cerrado = respuesta();
        await proyectoController.cerrar({ params: { id: creado.body.id } }, cerrado);
        const recuperado = await proyectos.findById(creado.body.id);
        expect(cerrado.body).toMatchObject({ estado: 'CERRADO', busquedaAbierta: false, busquedaAbiertaHasta: fecha });
        expect(recuperado.estaBusquedaAbierta()).toBe(false);
        expect(recuperado.perfiles[0].limiteColaboraciones).toBe(2);
        expect(recuperado.hitos[0].porcentajeConcrecion).toBe(25);
        expect(recuperado.fechaLimite).toEqual(new Date(datosProyecto.fechaLimite));
    });

    test('Swagger documenta campos opcionales de entrada y explícitos en las respuestas', () => {
        const swagger = generarSwagger();
        const schemas = swagger.components.schemas;
        expect(schemas.Proyecto.required).not.toContain('busquedaAbierta');
        expect(schemas.Proyecto.properties.busquedaAbiertaHasta.nullable).toBe(true);
        expect(schemas.ProyectoRespuesta.required).toEqual(expect.arrayContaining(['busquedaAbierta', 'busquedaAbiertaHasta']));
        expect(schemas.ProyectoRespuesta.required).toEqual(expect.arrayContaining(['colectivo', 'colectivoId']));
        expect(schemas.ProyectoRespuesta.properties.colectivoId.type).toBe('string');
        expect(schemas.ProyectoRespuesta.properties).not.toHaveProperty('hitos');
        const detalle = schemas.ProyectoDetalleRespuesta.allOf.find(schema => schema.properties);
        expect(detalle.properties.porcentajeAvance.nullable).toBe(true);
        expect(detalle.required).toEqual(expect.arrayContaining(['hitos', 'porcentajeAvance']));
        expect(schemas.HitoRespuesta.properties).not.toHaveProperty('proyecto');
        expect(swagger.paths['/api/proyectos/{id}'].get.responses['200'].content['application/json'].schema.$ref)
            .toBe('#/components/schemas/ProyectoDetalleRespuesta');
        expect(Object.keys(schemas.ProyectoActualizacion.properties).sort()).toEqual(['descripcion', 'enlaceCodigoFuente', 'enlaceSistemaEnFuncionamiento', 'titulo']);
        expect(schemas.ProyectoActualizacion.additionalProperties).toBe(false);
        const patch = swagger.paths['/api/proyectos/{id}'].patch;
        expect(patch.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/ProyectoDetalleRespuesta');
        expect(patch.security).toEqual([{ cookieAuth: [] }]);
        expect(patch.parameters ?? []).not.toContainEqual(expect.objectContaining({ in: 'header' }));
        expect(schemas.Perfil.required).toContain('limiteColaboraciones');
        expect(schemas.PerfilActualizacion.required ?? []).not.toContain('limiteColaboraciones');
    });
});

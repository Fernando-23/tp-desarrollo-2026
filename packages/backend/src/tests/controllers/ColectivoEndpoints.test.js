import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { randomUUID } from 'node:crypto';
import { serialize, deserialize } from 'node:v8';
import express from 'express';
import cookieParser from 'cookie-parser';
import { autenticarDePrueba, cookieDeColectivo, cookieDeColaboradora } from '../helpers/auth.js';
import { crearRoutes } from '../../routes/index.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { ColectivoService } from '../../services/ColectivoService.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { ColectivoRepository } from '../../repositories/ColectivoRepository.js';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { ColectivoModel } from '../../models/ColectivoModel.js';
import { ProyectoModel } from '../../models/ProyectoModel.js';
import { colectivoResponseSchema } from '../../schemas/ColectivoSchema.js';
import { generarSwagger } from '../../config/swagger.js';
import '../../docs/ColectivoDocs.js';

const copiar = value => deserialize(serialize(value));

describe('Lectura y edición de Mi colectivo', () => {
    let server, id, otroId, proyectoId, documentos, modelo;
    const ruta = (value = id) => `/api/colectivos/${value}`;
    // `sesion` es el header Cookie: por defecto, la del colectivo `id`; null = sin sesión.
    const consultar = (method, path, body, sesion = cookieDeColectivo(id)) => new Promise((resolve, reject) => {
        const content = body === undefined ? undefined : JSON.stringify(body);
        const req = request({ hostname: '127.0.0.1', port: server.address().port, method, path,
            headers: { ...(sesion === null ? {} : { Cookie: sesion }),
                ...(content === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(content) }),
            },
        }, res => {
            let text = '';
            res.setEncoding('utf8');
            res.on('data', chunk => { text += chunk; });
            res.on('error', reject);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(text) }); }
                catch (error) { reject(error); }
            });
        });
        req.on('error', reject);
        req.end(content);
    });
    beforeEach(async () => {
        id = randomUUID(); otroId = randomUUID(); proyectoId = randomUUID();
        documentos = new Map();
        for (const value of [id, otroId]) {
            const document = new ColectivoModel({ _id: value, nombre: value === id ? 'Organización original' : 'Otra organización',
                descripcion: 'Una causa construida en comunidad.', tipo: 'ong', pais: 'argentina', provincia: 'buenos_aires', ciudad: 'Avellaneda',
            });
            await document.validate();
            documentos.set(value, copiar(document.toObject()));
        }
        modelo = {
            findById: jest.fn(value => ({ lean: async () => copiar(documentos.get(value) ?? null) })),
            updateOne: jest.fn(async ({ _id }, { $set }, options) => {
                const original = documentos.get(_id);
                if (!original && !options?.upsert) return { matchedCount: 0 };
                const document = new ColectivoModel({ ...original, ...$set, _id });
                if (options?.runValidators) await document.validate();
                documentos.set(_id, copiar(document.toObject()));
                return { matchedCount: original ? 1 : 0 };
            }),
        };
        const colectivoRepository = new ColectivoRepository(modelo);
        const colectivoService = new ColectivoService(colectivoRepository);
        const proyecto = new ProyectoModel({ _id: proyectoId, titulo: 'Proyecto propio', descripcion: 'Prueba de relaciones',
            colectivoId: id, estado: 'PUBLICADO', fechaAlta: new Date(), busquedaAbierta: true, fechaLimite: new Date(Date.now() + 86400000), perfiles: [],
        });
        const proyectoRepository = new ProyectoRepository(colectivoRepository, {}, {
            findById: value => ({ lean: async () => value === proyectoId ? copiar(proyecto.toObject()) : null }),
        });
        const proyectoService = new ProyectoService(proyectoRepository, colectivoService, null, null, { cargarEnProyectos: async () => {} });
        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        app.use('/api', crearRoutes({ colectivoService, proyectoService }, autenticarDePrueba));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    });
    afterEach(async () => {
        if (server?.listening) await new Promise(resolve => server.close(resolve));
        jest.restoreAllMocks();
    });

    test('GET público coincide con ColectivoDTO, sin inferir proyectos desde el array vacío', async () => {
        const result = await consultar('GET', ruta(), undefined, null);
        expect(result.status).toBe(200);
        expect(colectivoResponseSchema.safeParse(result.body).success).toBe(true);
        expect(result.body).toMatchObject({ id, tipo: { nombre: 'ong' }, pais: 'argentina', provincia: 'buenos_aires', proyectos: [] });
        expect(modelo.updateOne).not.toHaveBeenCalled();
    });

    test('PATCH normaliza los cambios, conserva campos fijos y renombra al propietario en la lectura de proyectos', async () => {
        const otro = copiar(documentos.get(otroId));
        const result = await consultar('PATCH', ruta(), { nombre: '  Nuevo nombre  ', descripcion: '  Descripción actualizada del colectivo.  ', ciudad: '' });
        expect(result.status).toBe(200);
        expect(colectivoResponseSchema.safeParse(result.body).success).toBe(true);
        expect(result.body).toMatchObject({ nombre: 'Nuevo nombre', descripcion: 'Descripción actualizada del colectivo.', ciudad: null, tipo: { nombre: 'ong' }, pais: 'argentina', provincia: 'buenos_aires' });
        expect(modelo.updateOne).toHaveBeenCalledWith({ _id: id }, { $set: { nombre: 'Nuevo nombre', descripcion: 'Descripción actualizada del colectivo.', ciudad: null } }, { runValidators: true });
        expect((await consultar('GET', ruta())).body).toEqual(result.body);
        expect(documentos.get(otroId)).toEqual(otro);
        const lecturaProyecto = await consultar('GET', `/api/proyectos/${proyectoId}`);
        expect(lecturaProyecto.status).toBe(200);
        expect(lecturaProyecto.body).toMatchObject({ colectivo: 'Nuevo nombre', colectivoId: id });
    });

    test.each([null, '', '   ', '  Quilmes  '])('ciudad %p puede quitarse o normalizarse sin tocar otros campos', async ciudad => {
        const antes = (await consultar('GET', ruta())).body;
        const result = await consultar('PATCH', ruta(), { ciudad });
        const normalizada = ciudad?.trim() || null;
        expect(result.status).toBe(200);
        expect(result.body).toEqual({ ...antes, ciudad: normalizada });
        expect(modelo.updateOne.mock.calls[0][1]).toEqual({ $set: { ciudad: normalizada } });
    });

    test.each([
        {}, { nombre: '' }, { nombre: '  a  ' }, { nombre: null }, { nombre: 123 },
        { descripcion: ' corta ' }, { descripcion: null }, { ciudad: ' ab ' }, { ciudad: 5 },
        { tipo: 'fundacion' }, { pais: 'otro' }, { provincia: 'otra' }, { id: 'otro' }, { proyectos: [] },
    ])('rechaza datos inválidos o fijos %p sin cambios parciales', async body => {
        const antes = copiar(documentos.get(id));
        const result = await consultar('PATCH', ruta(), body);
        expect(result.status).toBe(400);
        expect(documentos.get(id)).toEqual(antes);
        expect(modelo.updateOne).not.toHaveBeenCalled();
    });

    test('un campo válido y otro inválido no producen escritura parcial', async () => {
        expect((await consultar('PATCH', ruta(), { nombre: 'Nombre válido', ciudad: 'ab' })).status).toBe(400);
        expect(documentos.get(id).nombre).toBe('Organización original');
        expect(modelo.updateOne).not.toHaveBeenCalled();
    });

    test.each([
        ['sin cookie', null],
        ['token alterado', `${cookieDeColectivo(id).slice(0, -2)}xx`],
    ])('PATCH %s responde 401 sin guardar', async (_, sesion) => {
        expect((await consultar('PATCH', ruta(), { nombre: 'Nuevo nombre' }, sesion)).status).toBe(401);
        expect(modelo.updateOne).not.toHaveBeenCalled();
    });

    test('el X-Colectivo-Id anterior ya no autentica', async () => {
        const req = await new Promise((resolve, reject) => {
            const content = JSON.stringify({ nombre: 'Nuevo nombre' });
            const r = request({ hostname: '127.0.0.1', port: server.address().port, method: 'PATCH', path: ruta(),
                headers: { 'X-Colectivo-Id': id, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(content) } },
            res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
            r.on('error', reject);
            r.end(content);
        });
        expect(req).toBe(401);
        expect(modelo.updateOne).not.toHaveBeenCalled();
    });

    test('rechaza otro colectivo, una persona colaboradora y UUID inválido sin guardar', async () => {
        expect((await consultar('PATCH', ruta(), { nombre: 'Nuevo nombre' }, cookieDeColectivo(otroId))).status).toBe(403);
        expect((await consultar('PATCH', ruta(), { nombre: 'Nuevo nombre' }, cookieDeColaboradora(id))).status).toBe(403);
        expect((await consultar('PATCH', ruta('invalido'), { nombre: 'Nuevo nombre' }, cookieDeColectivo('invalido'))).status).toBe(400);
        expect(modelo.updateOne).not.toHaveBeenCalled();
    });

    test('colectivo inexistente devuelve 404 sin crearlo', async () => {
        const ausente = randomUUID();
        expect((await consultar('PATCH', ruta(ausente), { nombre: 'Nuevo nombre' }, cookieDeColectivo(ausente))).status).toBe(404);
        expect((await consultar('GET', ruta(ausente))).status).toBe(404);
        expect(modelo.updateOne).not.toHaveBeenCalled();
        expect(documentos.size).toBe(2);
    });

    test('si desaparece entre lectura y escritura responde 404 sin upsert', async () => {
        const update = modelo.updateOne.getMockImplementation();
        modelo.updateOne.mockImplementationOnce(async (...args) => {
            documentos.delete(id);
            return update(...args);
        });
        expect((await consultar('PATCH', ruta(), { nombre: 'Nuevo nombre' })).status).toBe(404);
        expect(documentos.has(id)).toBe(false);
        expect(modelo.updateOne.mock.calls[0][2]).toEqual({ runValidators: true });
    });

    test('OpenAPI separa entrada de alta y respuesta y publica PATCH', () => {
        const schema = generarSwagger();
        const operations = schema.paths['/api/colectivos/{colectivoId}'];
        expect(operations.get.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/ColectivoRespuesta');
        expect(operations.patch.responses['403']).toBeDefined();
        expect(operations.patch.security).toEqual([{ cookieAuth: [] }]);
        expect(operations.patch.responses['401']).toBeDefined();
        expect(schema.components.schemas.ColectivoRespuesta.properties.tipo.type).toBe('object');
        expect(schema.components.schemas.ColectivoRespuesta.properties.pais.nullable).toBe(true);
    });
});

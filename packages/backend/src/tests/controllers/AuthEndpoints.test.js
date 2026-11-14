import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { randomUUID } from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import { crearAuthRoutes } from '../../routes/AuthRoutes.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { crearAutenticacion, requerirMismoActor, requerirRol } from '../../middlewares/Autenticacion.js';
import { AuthService } from '../../services/AuthService.js';
import { Usuario } from '../../domain/Usuario.js';
import { RolUsuario } from '../../domain/enums/RolUsuario.js';

const configuracion = {
    secreto: 'secreto-de-test-con-mas-de-32-caracteres',
    expiracionSegundos: 60,
    rondasHash: 4,
    cookie: { nombre: 'cav_token', secure: false },
};

describe('Endpoints de autenticación con cookie httpOnly', () => {
    let server, colectivoId, personaId, colectivoService, colaboradorService;

    beforeEach(async () => {
        colectivoId = randomUUID();
        personaId = randomUUID();
        const usuarios = [];
        const repo = {
            save: jest.fn(async u => { usuarios.push(u); return u; }),
            findById: jest.fn(async id => usuarios.find(u => u.id === id) ?? null),
            findByEmail: jest.fn(async email => usuarios.find(u => u.email === Usuario.normalizarEmail(email)) ?? null),
        };
        // El alta del actor genera su id; acá se fija para poder comprobarlo.
        colectivoService = { cargarColectivo: jest.fn(async () => ({ id: colectivoId })), eliminarColectivo: jest.fn() };
        colaboradorService = { crearColaborador: jest.fn(async () => ({ id: personaId })), eliminarColaborador: jest.fn() };
        const authService = new AuthService(repo, colectivoService, colaboradorService, configuracion);
        const autenticar = crearAutenticacion(authService, configuracion.cookie.nombre);

        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        app.use('/api/auth', crearAuthRoutes(authService, configuracion, autenticar));
        // Ruta privada de ejemplo para probar los guards encadenados.
        app.get('/api/colectivos/:colectivoId/privado', autenticar, requerirRol(RolUsuario.COLECTIVO), requerirMismoActor('colectivoId'),
            (req, res) => res.json({ ok: true }));
        app.use(errorHandler);

        server = createServer(app);
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    });

    afterEach(async () => {
        await new Promise(resolve => server.close(resolve));
    });

    const consultar = (method, path, { body, cookie } = {}) => new Promise((resolve, reject) => {
        const content = body === undefined ? undefined : JSON.stringify(body);
        const req = request({
            hostname: '127.0.0.1', port: server.address().port, method, path,
            headers: {
                ...(cookie ? { Cookie: cookie } : {}),
                ...(content === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(content) }),
            },
        }, res => {
            let text = '';
            res.on('data', chunk => { text += chunk; });
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: text ? JSON.parse(text) : null }));
        });
        req.on('error', reject);
        if (content !== undefined) req.write(content);
        req.end();
    });

    const cookieDe = res => res.headers['set-cookie']?.[0]?.split(';')[0];
    const colectivo = { nombre: 'Comedor Los Pibes', descripcion: 'Cocinamos para el barrio', tipo: 'comedor' };
    const registrar = () => consultar('POST', '/api/auth/registro', {
        body: { email: 'colectivo@ejemplo.org', password: 'clave-segura', rol: 'COLECTIVO', colectivo },
    });

    test('registro crea el colectivo con su usuario y deja la sesión iniciada', async () => {
        const res = await registrar();

        expect(res.status).toBe(201);
        expect(res.body).toEqual({ id: expect.any(String), email: 'colectivo@ejemplo.org', rol: 'COLECTIVO', actorId: colectivoId });
        expect(colectivoService.cargarColectivo).toHaveBeenCalledWith(colectivo);
        const sesion = await consultar('GET', '/api/auth/sesion', { cookie: cookieDe(res) });
        expect(sesion.body.actorId).toBe(colectivoId);
    });

    test('registro de una persona colaboradora crea la persona', async () => {
        const res = await consultar('POST', '/api/auth/registro', {
            body: { email: 'ada@ejemplo.org', password: 'clave-segura', rol: 'COLABORADORA', persona: { nombre: 'Ada' } },
        });

        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({ rol: 'COLABORADORA', actorId: personaId });
        expect(colaboradorService.crearColaborador).toHaveBeenCalledWith(expect.objectContaining({
            nombre: 'Ada',
            mediosDeContacto: [{ tipo: 'EMAIL', valor: 'ada@ejemplo.org' }],
        }));
    });

    test.each([
        ['datos del colectivo más un actorId', { rol: 'COLECTIVO', colectivo, actorId: randomUUID() }],
        ['solo un actorId, como el registro anterior', { rol: 'COLECTIVO', actorId: randomUUID() }],
        ['datos de persona con rol COLECTIVO', { rol: 'COLECTIVO', persona: { nombre: 'Ada' } }],
        ['un rol inexistente', { rol: 'ADMIN', colectivo }],
        ['un colectivo sin descripción', { rol: 'COLECTIVO', colectivo: { nombre: 'Comedor', tipo: 'comedor' } }],
    ])('registro con %s responde 400 sin crear nada', async (_, datos) => {
        const res = await consultar('POST', '/api/auth/registro', {
            body: { email: 'colectivo@ejemplo.org', password: 'clave-segura', ...datos },
        });

        expect(res.status).toBe(400);
        expect(res.headers['set-cookie']).toBeUndefined();
        expect(colectivoService.cargarColectivo).not.toHaveBeenCalled();
        expect(colaboradorService.crearColaborador).not.toHaveBeenCalled();
    });

    test('registro con un email ya usado responde 409 sin crear otro colectivo', async () => {
        await registrar();
        const res = await registrar();

        expect(res.status).toBe(409);
        expect(colectivoService.cargarColectivo).toHaveBeenCalledTimes(1);
    });

    test('login guarda el JWT en una cookie httpOnly y no lo expone en el body', async () => {
        await registrar();
        const res = await consultar('POST', '/api/auth/login', { body: { email: 'COLECTIVO@ejemplo.org', password: 'clave-segura' } });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ id: expect.any(String), email: 'colectivo@ejemplo.org', rol: 'COLECTIVO', actorId: colectivoId });
        const setCookie = res.headers['set-cookie'][0];
        expect(setCookie).toMatch(/^cav_token=/);
        expect(setCookie).toMatch(/HttpOnly/);
        expect(setCookie).toMatch(/SameSite=Lax/);
        expect(JSON.stringify(res.body)).not.toContain(cookieDe(res).split('=')[1]);
    });

    test('login con contraseña incorrecta responde 401 sin cookie', async () => {
        await registrar();
        const res = await consultar('POST', '/api/auth/login', { body: { email: 'colectivo@ejemplo.org', password: 'mala-clave' } });

        expect(res.status).toBe(401);
        expect(res.headers['set-cookie']).toBeUndefined();
    });

    test('GET /sesion responde 401 sin cookie y 200 con la cookie del login', async () => {
        const cookie = cookieDe(await registrar());

        expect((await consultar('GET', '/api/auth/sesion')).status).toBe(401);
        const res = await consultar('GET', '/api/auth/sesion', { cookie });
        expect(res.status).toBe(200);
        expect(res.body.actorId).toBe(colectivoId);
    });

    test('un token alterado responde 401', async () => {
        const cookie = cookieDe(await registrar());
        const res = await consultar('GET', '/api/auth/sesion', { cookie: `${cookie.slice(0, -2)}xx` });
        expect(res.status).toBe(401);
    });

    test('logout borra la cookie', async () => {
        const res = await consultar('POST', '/api/auth/logout');
        expect(res.status).toBe(204);
        expect(res.headers['set-cookie'][0]).toMatch(/^cav_token=;.*Expires=Thu, 01 Jan 1970/);
    });

    test('los guards permiten al colectivo dueño y rechazan a otro con 403', async () => {
        const cookie = cookieDe(await registrar());

        expect((await consultar('GET', `/api/colectivos/${colectivoId}/privado`, { cookie })).status).toBe(200);
        expect((await consultar('GET', `/api/colectivos/${randomUUID()}/privado`, { cookie })).status).toBe(403);
        expect((await consultar('GET', `/api/colectivos/${colectivoId}/privado`)).status).toBe(401);
    });
});

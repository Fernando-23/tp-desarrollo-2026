import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';
import { crearAuthRoutes } from '../../routes/AuthRoutes.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { crearAutenticacion } from '../../middlewares/Autenticacion.js';
import { AuthService } from '../../services/AuthService.js';
import { RecuperacionContrasenaService } from '../../services/RecuperacionContrasenaService.js';
import { MENSAJE_RECUPERACION } from '../../controllers/AuthController.js';
import { Usuario } from '../../domain/Usuario.js';

const configuracion = {
    secreto: 'secreto-de-test-con-mas-de-32-caracteres',
    expiracionSegundos: 60,
    rondasHash: 4,
    cookie: { nombre: 'cav_token', secure: false },
};

describe('Endpoints de recuperación de contraseña', () => {
    let server, enviador, usuarios;

    beforeEach(async () => {
        usuarios = [];
        const repo = {
            save: jest.fn(async u => { usuarios.push(u); return u; }),
            findById: jest.fn(async id => usuarios.find(u => u.id === id) ?? null),
            findByEmail: jest.fn(async email => usuarios.find(u => u.email === Usuario.normalizarEmail(email)) ?? null),
            actualizarPasswordHash: jest.fn(async (id, passwordHash) => {
                const indice = usuarios.findIndex(u => u.id === id);
                usuarios[indice] = new Usuario({ ...usuarios[indice], passwordHash });
            }),
        };
        const pedidos = new Map();
        const pedidosRepo = {
            buscarPorUsuario: async usuarioId => [...pedidos.values()].find(p => p.usuarioId === usuarioId) ?? null,
            reemplazar: async pedido => { pedidos.clear(); pedidos.set(pedido.tokenHash, pedido); },
            consumir: async hash => { const p = pedidos.get(hash) ?? null; pedidos.delete(hash); return p; },
        };
        enviador = { enviarEmail: jest.fn(async () => true) };
        const colectivoService = { cargarColectivo: jest.fn(async () => ({ id: 'colectivo-1' })), eliminarColectivo: jest.fn() };
        const authService = new AuthService(repo, colectivoService, null, configuracion);
        const recuperacion = new RecuperacionContrasenaService(repo, pedidosRepo, authService, enviador,
            { appUrl: 'http://localhost:3000', vigenciaMinutos: 10, rondasHash: 4, mostrarEnlaceEnConsola: false });

        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        app.use('/api/auth', crearAuthRoutes(authService, configuracion, crearAutenticacion(authService, 'cav_token'), recuperacion));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

        await consultar('POST', '/api/auth/registro', {
            body: { email: 'colectivo@ejemplo.org', password: 'clave-vieja', rol: 'COLECTIVO',
                colectivo: { nombre: 'Comedor', descripcion: 'Cocinamos para el barrio', tipo: 'comedor' } },
        });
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
    const esperarEnvio = () => new Promise(resolve => setTimeout(resolve, 50));
    const tokenEnviado = () => enviador.enviarEmail.mock.calls.at(-1)[0].texto.match(/#token=([\w-]+)/)[1];

    test('responde 202 con el mismo mensaje exista o no la cuenta, y solo envía a la que existe', async () => {
        const existente = await consultar('POST', '/api/auth/recuperacion', { body: { email: 'Colectivo@Ejemplo.org' } });
        const inexistente = await consultar('POST', '/api/auth/recuperacion', { body: { email: 'nadie@ejemplo.org' } });
        await esperarEnvio();

        expect(existente).toMatchObject({ status: 202, body: { message: MENSAJE_RECUPERACION } });
        expect(inexistente).toMatchObject({ status: 202, body: existente.body });
        expect(enviador.enviarEmail).toHaveBeenCalledTimes(1);
        expect(enviador.enviarEmail.mock.calls[0][0].destino).toBe('colectivo@ejemplo.org');
    });

    test('si el proveedor de email falla igual responde 202 y deja el error en el log', async () => {
        const error = jest.spyOn(console, 'error').mockImplementation(() => {});
        enviador.enviarEmail.mockRejectedValueOnce(new Error('Brevo caído'));
        const res = await consultar('POST', '/api/auth/recuperacion', { body: { email: 'colectivo@ejemplo.org' } });
        await esperarEnvio();

        expect(res.status).toBe(202);
        expect(error).toHaveBeenCalledWith(expect.stringContaining('recuperación'), expect.any(Error));
        error.mockRestore();
    });

    test('un email inválido responde 400', async () => {
        const res = await consultar('POST', '/api/auth/recuperacion', { body: { email: 'no-es-email' } });
        expect(res.status).toBe(400);
    });

    test('restablecer cambia la contraseña e inicia sesión; el enlace no sirve dos veces', async () => {
        await consultar('POST', '/api/auth/recuperacion', { body: { email: 'colectivo@ejemplo.org' } });
        await esperarEnvio();
        const token = tokenEnviado();

        const res = await consultar('POST', '/api/auth/restablecer', { body: { token, password: 'clave-nueva-1' } });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ email: 'colectivo@ejemplo.org', rol: 'COLECTIVO', actorId: 'colectivo-1' });
        const sesion = await consultar('GET', '/api/auth/sesion', { cookie: cookieDe(res) });
        expect(sesion.status).toBe(200);

        const viejo = await consultar('POST', '/api/auth/login', { body: { email: 'colectivo@ejemplo.org', password: 'clave-vieja' } });
        const nuevo = await consultar('POST', '/api/auth/login', { body: { email: 'colectivo@ejemplo.org', password: 'clave-nueva-1' } });
        expect(viejo.status).toBe(401);
        expect(nuevo.status).toBe(200);

        const reuso = await consultar('POST', '/api/auth/restablecer', { body: { token, password: 'otra-clave-2' } });
        expect(reuso.status).toBe(400);
        expect(reuso.body.message).toMatch(/venció o ya fue usado/);
        expect(reuso.headers['set-cookie']).toBeUndefined();
    });

    test.each([
        ['una contraseña corta', { token: 'algo', password: 'corta' }],
        ['sin token', { password: 'clave-nueva-1' }],
        ['campos de más', { token: 'algo', password: 'clave-nueva-1', email: 'x@y.org' }],
    ])('restablecer con %s responde 400', async (_, body) => {
        const res = await consultar('POST', '/api/auth/restablecer', { body });
        expect(res.status).toBe(400);
    });
});

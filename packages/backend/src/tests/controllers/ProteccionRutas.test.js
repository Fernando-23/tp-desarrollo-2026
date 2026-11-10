import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { randomUUID } from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import { crearRoutes } from '../../routes/index.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { autenticarDePrueba, cookieDeColaboradora, cookieDeColectivo } from '../helpers/auth.js';

// Mapa de qué rutas son públicas y cuáles privadas. Si alguien agrega o abre una ruta, este test lo marca.
// Los services son stubs: acá solo importa si la request pasa o no la barrera de auth.
const colectivoId = randomUUID();
const personaId = randomUUID();
const proyectoId = randomUUID();
const otroId = randomUUID();

const PRIVADAS_DE_COLECTIVO = [
    ['PATCH', `/api/colectivos/${colectivoId}`],
    ['GET', `/api/colectivos/${colectivoId}/notificaciones`],
    ['POST', `/api/colectivos/${colectivoId}/notificaciones`],
    ['GET', `/api/colectivos/${colectivoId}/postulaciones`],
    ['PATCH', `/api/colectivos/${colectivoId}/postulaciones/${otroId}/aceptacion`],
    ['PATCH', `/api/colectivos/${colectivoId}/postulaciones/${otroId}/rechazo`],
    ['PATCH', `/api/colectivos/${colectivoId}/postulaciones/${otroId}/baja`],
    ['DELETE', `/api/colectivos/${colectivoId}/proyectos/${proyectoId}/participantes/${personaId}`],
];
const PRIVADAS_DE_PROYECTO = [
    ['POST', '/api/proyectos'],
    ['PATCH', `/api/proyectos/${proyectoId}`],
    ['PATCH', `/api/proyectos/${proyectoId}/cierre`],
    ['GET', `/api/proyectos/${proyectoId}/perfiles/${otroId}/colaboradores-compatibles`],
    ['POST', `/api/proyectos/${proyectoId}/perfiles`],
    ['PATCH', `/api/proyectos/${proyectoId}/perfiles/${otroId}`],
    ['DELETE', `/api/proyectos/${proyectoId}/perfiles/${otroId}`],
];
const PRIVADAS_DE_PERSONA = [
    ['PATCH', `/api/colaboradores/${personaId}`],
    ['GET', `/api/colaboradores/${personaId}/medios-de-contacto`],
    ['POST', `/api/colaboradores/${personaId}/medios-de-contacto`],
    ['PATCH', `/api/colaboradores/${personaId}/medios-de-contacto/${otroId}`],
    ['DELETE', `/api/colaboradores/${personaId}/medios-de-contacto/${otroId}`],
    ['POST', `/api/colaboradores/${personaId}/cuentas`],
    ['DELETE', `/api/colaboradores/${personaId}/cuentas/GITHUB/usuario`],
    ['GET', `/api/colaboradores/${personaId}/notificaciones`],
    ['GET', `/api/colaboradores/${personaId}/postulaciones`],
    ['POST', `/api/colaboradores/${personaId}/postulaciones`],
    ['DELETE', `/api/colaboradores/${personaId}/proyectos/${proyectoId}/participacion`],
];
const PUBLICAS = [
    ['GET', '/api/health'],
    ['GET', '/api/proyectos'],
    ['GET', `/api/proyectos/${proyectoId}`],
    ['GET', `/api/proyectos/compatibles?colaboradorId=${personaId}`],
    ['GET', `/api/proyectos/${proyectoId}/perfiles`],
    ['GET', `/api/proyectos/${proyectoId}/perfiles/${otroId}`],
    ['GET', `/api/colectivos/${colectivoId}`],
    ['GET', `/api/colectivos/${colectivoId}/proyectos`],
    ['GET', '/api/colaboradores'],
    ['GET', `/api/colaboradores/${personaId}`],
    ['GET', '/api/habilidades'],
    ['GET', '/api/habilidades/react'],
];

describe('Protección de rutas', () => {
    let server;

    beforeAll(async () => {
        // Proyecto existente y de `colectivoId`, para que el guard de proyecto propio pueda decidir.
        const proyectoService = { obtenerProyectoPorId: async () => ({ colectivo: { id: colectivoId } }) };
        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        app.use('/api', crearRoutes({ proyectoService }, autenticarDePrueba));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    });

    afterAll(async () => {
        await new Promise(resolve => server.close(resolve));
    });

    const estado = (method, path, cookie) => new Promise((resolve, reject) => {
        const req = request({ hostname: '127.0.0.1', port: server.address().port, method, path,
            headers: { 'Content-Type': 'application/json', 'Content-Length': 2, ...(cookie ? { Cookie: cookie } : {}) },
        }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
        req.on('error', reject);
        req.end('{}');
    });

    test('crearRoutes no se arma sin middleware de autenticación', () => {
        expect(() => crearRoutes({})).toThrow(/autenticación/);
    });

    test.each([...PRIVADAS_DE_COLECTIVO, ...PRIVADAS_DE_PROYECTO, ...PRIVADAS_DE_PERSONA])('%s %s sin sesión responde 401', async (method, path) => {
        expect(await estado(method, path)).toBe(401);
    });

    test.each(PUBLICAS)('%s %s es pública', async (method, path) => {
        expect(await estado(method, path)).not.toBe(401);
    });

    // Las altas sueltas se reemplazaron por POST /api/auth/registro, que crea actor y usuario juntos.
    test.each([['POST', '/api/colectivos'], ['POST', '/api/colaboradores']])('%s %s ya no existe (404)', async (method, path) => {
        expect(await estado(method, path)).toBe(404);
        expect(await estado(method, path, cookieDeColectivo(colectivoId))).toBe(404);
    });

    test('POST /api/habilidades pide sesión, de cualquier rol', async () => {
        expect(await estado('POST', '/api/habilidades')).toBe(401);
        expect(await estado('POST', '/api/habilidades', cookieDeColaboradora(personaId))).not.toBe(401);
    });

    test.each(PRIVADAS_DE_COLECTIVO)('%s %s rechaza a otro colectivo y a una persona (403)', async (method, path) => {
        expect(await estado(method, path, cookieDeColectivo(otroId))).toBe(403);
        expect(await estado(method, path, cookieDeColaboradora(colectivoId))).toBe(403);
    });

    test.each(PRIVADAS_DE_PROYECTO)('%s %s rechaza a una persona colaboradora (403)', async (method, path) => {
        expect(await estado(method, path, cookieDeColaboradora(colectivoId))).toBe(403);
    });

    test.each(PRIVADAS_DE_PROYECTO.filter(([, path]) => path !== '/api/proyectos'))('%s %s rechaza a un colectivo que no es dueño (403)', async (method, path) => {
        expect(await estado(method, path, cookieDeColectivo(otroId))).toBe(403);
    });

    test.each(PRIVADAS_DE_PERSONA)('%s %s rechaza a otra persona y a un colectivo (403)', async (method, path) => {
        expect(await estado(method, path, cookieDeColaboradora(otroId))).toBe(403);
        expect(await estado(method, path, cookieDeColectivo(personaId))).toBe(403);
    });
});

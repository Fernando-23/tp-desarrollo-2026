import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';
import { crearRoutes } from '../../routes/index.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { ColaboradorService } from '../../services/ColaboradorService.js';
import { HabilidadService } from '../../services/HabilidadService.js';
import { PostulacionService } from '../../services/PostulacionService.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { crearColaboradorRepository } from '../helpers/crearColaboradorRepository.js';
import { autenticarDePrueba, cookieDeColaboradora, cookieDeColectivo } from '../helpers/auth.js';
import { colaboradorResponseSchema } from '../../schemas/ColaboradorSchema.js';

// HTTP y dominio reales; almacenamiento aislado, sin Mongo ni proveedores externos.
describe('Edición de habilidades del perfil propio', () => {
    let server, persona, repository, perfil, postulaciones;
    const react = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
    const node = new Habilidad({ codigo: 'node.js', titulo: 'Node.js', descripcion: 'Backend' });
    const consultar = (method, path, body, cookie = cookieDeColaboradora(persona.id)) => new Promise((resolve, reject) => {
        const req = request({ hostname: '127.0.0.1', port: server.address().port, method, path,
            headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) } }, res => {
            let contenido = '';
            res.setEncoding('utf8');
            res.on('data', parte => { contenido += parte; });
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(contenido) }); }
                catch (error) { reject(error); }
            });
            res.on('error', reject);
        });
        req.on('error', reject);
        req.end(body === undefined ? undefined : JSON.stringify(body));
    });
    const ruta = () => `/api/colaboradores/${persona.id}`;

    beforeEach(async () => {
        const catalogo = { buscarPorCodigo: async codigo => [react, node].find(h => h.codigo === codigo) ?? null };
        repository = crearColaboradorRepository(catalogo);
        const colaboradorService = new ColaboradorService(repository, new HabilidadService(catalogo));
        persona = await colaboradorService.crearColaborador({ nombreFantasia: 'Ana', habilidades: ['react'],
            cuentas: [{ tipo: 'GITHUB', nombreUsuario: 'ana' }], mediosDeContacto: [{ tipo: 'EMAIL', valor: 'ana@example.org' }] });
        jest.spyOn(repository, 'save');
        const colectivo = new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        const proyecto = new Proyecto({ titulo: 'Proyecto', descripcion: 'Desarrollo comunitario', colectivo, fechaLimite: new Date(Date.now() + 86400000) });
        perfil = new Perfil({ proyecto, nombre: 'Backend', descripcion: 'Servicios de la comunidad', unidadCompromiso: 'HORAS_MENSUALES',
            cantidadHoras: 8, modalidadesColaboracion: ['GRATUITA'], habilidadesRequeridas: [node] });
        proyecto.agregarPerfil(perfil);
        postulaciones = [];
        const postulacionService = new PostulacionService({
            save: async p => { postulaciones.push(p); return p; },
            findByPersonaId: async id => postulaciones.filter(p => p.personaColaboradora.id === id),
            cargarEnProyectos: async proyectos => {
                for (const p of proyectos) for (const rol of p.perfiles) rol.postulaciones = postulaciones.filter(x => x.perfil.id === rol.id);
            },
        },{ findById: async id => id === proyecto.id ? proyecto : null }, null, colaboradorService);
        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        app.use('/api', crearRoutes({ colaboradorService, postulacionService }, autenticarDePrueba));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    });
    afterEach(async () => {
        if (server?.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    });

    test('reemplaza por códigos únicos y permite guardar datos personales en el mismo PATCH', async () => {
        const resultado = await consultar('PATCH', ruta(), { habilidades: [' node.js ', 'react', 'node.js'], presentacion: 'Nueva presentación' });
        expect(resultado.status).toBe(200);
        expect(colaboradorResponseSchema.safeParse(resultado.body).success).toBe(true);
        expect(resultado.body.habilidades.map(h => h.codigo)).toEqual(['node.js', 'react']);
        expect(resultado.body.presentacion).toBe('Nueva presentación');
        const lectura = await consultar('GET', ruta());
        expect(lectura.body).toEqual(resultado.body);
        expect(lectura.body.cuentas).toEqual([{ tipo: 'GITHUB', nombreUsuario: 'ana' }]);
        expect(lectura.body).not.toHaveProperty('mediosDeContacto');
        expect((await repository.findById(persona.id)).mediosDeContacto).toEqual(persona.mediosDeContacto);
    });

    test('omitir habilidades conserva y [] elimina todas', async () => {
        expect((await consultar('PATCH', ruta(), { presentacion: 'Otra presentación' })).body.habilidades.map(h => h.codigo)).toEqual(['react']);
        expect((await consultar('PATCH', ruta(), { habilidades: [] })).body.habilidades).toEqual([]);
        expect((await consultar('GET', ruta())).body.habilidades).toEqual([]);
    });

    test.each([null, 'react', [null], [1], [''], ['   '], [{}]].map(habilidades => [habilidades]))('rechaza habilidades mal formadas %p sin guardar', async habilidades => {
        const resultado = await consultar('PATCH', ruta(), { nombreFantasia: 'Nuevo', habilidades });
        expect(resultado.status).toBe(400);
        expect(repository.save).not.toHaveBeenCalled();
        expect((await consultar('GET', ruta())).body.nombreFantasia).toBe('Ana');
    });

    test('un código desconocido devuelve 404 sin cambiar ningún campo', async () => {
        const resultado = await consultar('PATCH', ruta(), { nombreFantasia: 'Nuevo', habilidades: ['node.js', 'no-existe'] });
        expect(resultado.status).toBe(404);
        expect(repository.save).not.toHaveBeenCalled();
        expect((await consultar('GET', ruta())).body).toMatchObject({ nombreFantasia: 'Ana', habilidades: [{ codigo: 'react' }] });
    });

    test.each([{}, { habilidades: [], cuentas: [] }, { habilidades: [], mediosDeContacto: [] }])('mantiene PATCH estricto para %p', async body => {
        expect((await consultar('PATCH', ruta(), body)).status).toBe(400);
        expect(repository.save).not.toHaveBeenCalled();
    });

    test.each(['sin sesión', 'otra persona', 'colectivo'])('rechaza edición con %s', async caso => {
        const cookie = caso === 'sin sesión' ? null : caso === 'colectivo' ? cookieDeColectivo(persona.id) : cookieDeColaboradora('otra-persona');
        expect((await consultar('PATCH', ruta(), { habilidades: [] }, cookie)).status).toBe(caso === 'sin sesión' ? 401 : 403);
        expect(repository.save).not.toHaveBeenCalled();
    });

    test('las nuevas habilidades se usan al postular y quitarlas no cambia una participación anterior', async () => {
        const path = `${ruta()}/postulaciones`;
        const body = { proyectoId: perfil.proyecto.id, perfilId: perfil.id };
        expect((await consultar('POST', path, body)).status).toBe(409);
        expect((await consultar('PATCH', ruta(), { habilidades: ['node.js'] })).status).toBe(200);
        expect((await consultar('POST', path, body)).status).toBe(201);
        postulaciones[0].aceptar();
        expect((await consultar('PATCH', ruta(), { habilidades: [] })).status).toBe(200);
        expect((await consultar('POST', path, body)).status).toBe(409);
        expect(postulaciones).toHaveLength(1);
        expect((await consultar('GET', path)).body[0].estado).toBe('ACEPTADA');
    });
});

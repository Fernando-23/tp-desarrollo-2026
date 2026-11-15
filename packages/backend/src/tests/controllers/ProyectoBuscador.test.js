import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { serialize, deserialize } from 'node:v8';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { crearRoutes } from '../../routes/index.js';
import { autenticarDePrueba } from '../helpers/auth.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { ColectivoRepository } from '../../repositories/ColectivoRepository.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { ColectivoService } from '../../services/ColectivoService.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { generarSwagger } from '../../config/swagger.js';
import '../../docs/ProyectoDocs.js';

// Colecciones controladas para probar HTTP, repositorios y proyecciones sin Mongo real.
const copiar = dato => deserialize(serialize(dato));
function valores(dato, ruta) {
    if (Array.isArray(dato)) return dato.flatMap(item => valores(item, ruta));
    if (!ruta.length) return [dato];
    return valores(dato?.[ruta[0]], ruta.slice(1));
}
function coincide(doc, filtro) {
    return Object.entries(filtro).every(([campo, condicion]) => {
        if (campo === '$or') return condicion.some(item => coincide(doc, item));
        return valores(doc, campo.split('.')).some(valor => condicion instanceof RegExp
            ? typeof valor === 'string' && condicion.test(valor)
            : condicion?.$in ? condicion.$in.includes(valor) : valor === condicion);
    });
}
function modeloControlado() {
    const documentos = new Map();
    return {
        updateOne: async ({ _id }, { $set }) => documentos.set(_id, copiar({ _id, ...$set })),
        findById: id => ({ lean: async () => copiar(documentos.get(id) ?? null) }),
        find: jest.fn((filtro = {}) => {
            const consulta = { lean: async () => copiar([...documentos.values()].filter(doc => coincide(doc, filtro))) };
            consulta.select = () => consulta;
            return consulta;
        }),
    };
}

describe('Buscador de proyectos: resultados, alcance y participaciones', () => {
    let server, colectivo, vacio, propio, ajeno, modelos, cargarEnProyectos;
    const consultar = path => new Promise((resolve, reject) => {
        const req = request({ hostname: '127.0.0.1', port: server.address().port, path }, res => {
            let texto = '';
            res.setEncoding('utf8');
            res.on('data', parte => { texto += parte; });
            res.on('error', reject);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(texto) }); }
                catch (error) { reject(error); }
            });
        });
        req.on('error', reject);
        req.end();
    });
    const buscar = q => consultar(`/api/proyectos/buscador?q=${encodeURIComponent(q)}`);
    const porColectivo = (q, id = colectivo.id) => consultar(`/api/colectivos/${id}/proyectos${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`);

    beforeEach(async () => {
        modelos = { colectivos: modeloControlado(), proyectos: modeloControlado() };
        const colectivos = new ColectivoRepository(modelos.colectivos);
        const colectivoService = new ColectivoService(colectivos);
        const crearColectivo = nombre => new Colectivo({ nombre, descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        colectivo = crearColectivo('Red Sur (UTN)');
        vacio = crearColectivo('Sin proyectos');
        const otro = crearColectivo('Red Norte');
        await Promise.all([colectivo, vacio, otro].map(c => colectivos.save(c)));
        const habilidades = new Map(['react', 'node.js'].map(codigo => [codigo, new Habilidad({ codigo, titulo: codigo, descripcion: 'Desarrollo' })]));
        const proyectos = new ProyectoRepository(colectivos, { buscarPorCodigo: async codigo => habilidades.get(codigo) }, modelos.proyectos);
        const crearProyecto = (duenio, titulo, descripcion) => {
            const proyecto = new Proyecto({ colectivo: duenio, titulo, descripcion, fechaLimite: new Date(Date.now() + 86400000) });
            proyecto.agregarPerfil(new Perfil({ proyecto, nombre: 'Desarrollo', descripcion: 'Desarrollo de interfaces',
                unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'],
                habilidadesRequeridas: [habilidades.get('react')], habilidadesOpcionales: [habilidades.get('node.js')], limiteColaboraciones: 5 }));
            return proyecto;
        };
        propio = crearProyecto(colectivo, 'Mapa solidario', 'Coordina aportes del barrio');
        ajeno = crearProyecto(otro, 'Mapa de alimentos', 'Organiza donaciones de comida');
        const crearPersona = () => new PersonaColaboradora({ nombre: 'Identidad privada', apellido: 'Reservada', habilidades: [habilidades.get('react')], mediosDeContacto: [{ tipo: 'EMAIL', valor: 'privado@example.org' }] });
        const persona = crearPersona();
        const rol = propio.perfiles[0];
        rol.postular(persona).rechazar();
        rol.postular(persona).aceptar();
        rol.postular(crearPersona(), { esAnonima: true }).aceptar();
        rol.postular(crearPersona());
        const participaciones = [...rol.postulaciones];
        await Promise.all([propio, ajeno].map(p => proyectos.save(p)));
        cargarEnProyectos = jest.fn(async encontrados => {
            for (const proyecto of encontrados) {
                for (const perfil of proyecto.perfiles) perfil.postulaciones = perfil.id === rol.id ? participaciones : [];
            }
        });
        const proyectoService = new ProyectoService(proyectos, colectivoService, null, null, { cargarEnProyectos });
        const app = express();
        app.use('/api', crearRoutes({ proyectoService }, autenticarDePrueba));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    });
    afterEach(async () => { if (server?.listening) await new Promise(resolve => server.close(resolve)); });

    test.each([
        ['mApA', 'ambos'], ['barrio', 'propio'], ['sUr (uTn)', 'propio'],
        ['react', 'ambos'], ['node.js', 'ambos'], ['  barrio  ', 'propio'],
    ])('busca %s por texto, colectivo y códigos de habilidades', async (texto, resultado) => {
        const encontrados = await buscar(texto);
        expect(encontrados.status).toBe(200);
        expect(encontrados.body.map(p => p.id)).toEqual(resultado === 'ambos' ? [propio.id, ajeno.id] : [propio.id]);
    });

    test.each(['.*', '[', '^Mapa$', 'nodeXjs'])('trata %s como texto literal y no como una expresión regular', async texto => {
        expect(await buscar(texto)).toEqual({ status: 200, body: [] });
    });

    test('buscar conserva ocupantes, estados y anonimato del catálogo, detalle y listado por colectivo', async () => {
        const listado = await consultar('/api/proyectos');
        const detalle = await consultar(`/api/proyectos/${propio.id}`);
        const busqueda = await buscar('Mapa');
        const propia = await porColectivo('Mapa');
        const esperadas = listado.body.find(p => p.id === propio.id).perfiles[0].postulacionesAceptadas;
        expect(esperadas).toHaveLength(2);
        expect(esperadas.every(p => p.estado === 'ACEPTADA')).toBe(true);
        expect(esperadas.find(p => p.esAnonima).personaId).toBeNull();
        for (const dto of [detalle.body, busqueda.body.find(p => p.id === propio.id), propia.body[0]]) {
            expect(dto.perfiles[0].postulacionesAceptadas).toEqual(esperadas);
            expect(JSON.stringify(dto)).not.toMatch(/privado@example|Identidad privada|mediosDeContacto|personaColaboradora/);
        }
        expect(cargarEnProyectos).toHaveBeenCalledTimes(4);
    });

    test('el filtro del colectivo se aplica junto al texto y nunca incorpora proyectos ajenos', async () => {
        for (const q of ['Mapa', 'react', 'Red Sur', 'node.js']) {
            const resultado = await porColectivo(q);
            expect(resultado.status).toBe(200);
            expect(resultado.body.map(p => p.id)).toEqual([propio.id]);
        }
        expect(await porColectivo('Red Norte')).toEqual({ status: 200, body: [] });
        expect(await porColectivo('Mapa', vacio.id)).toEqual({ status: 200, body: [] });
    });

    test('sin texto lista los propios y el buscador público vacío devuelve []', async () => {
        for (const q of [undefined, '', '   ']) {
            const resultado = await porColectivo(q);
            expect(resultado.status).toBe(200);
            expect(resultado.body.map(p => p.id)).toEqual([propio.id]);
        }
        expect(await buscar('   ')).toEqual({ status: 200, body: [] });
    });

    test('mantiene 404 para colectivo ausente, incluso al buscar', async () => {
        expect((await porColectivo('Mapa', randomUUID())).status).toBe(404);
    });

    test.each(['', '?q=react&q=node', '?q[texto]=react', '?q=react&colectivoId=otro'])('rechaza la consulta pública inválida %s antes de consultar persistencia', async query => {
        expect((await consultar(`/api/proyectos/buscador${query}`)).status).toBe(400);
        expect(modelos.proyectos.find).not.toHaveBeenCalled();
        expect(modelos.colectivos.find).not.toHaveBeenCalled();
    });

    test.each(['?q=react&q=node', '?q[texto]=react', '?q=react&colectivoId=otro'])('rechaza filtros propios inválidos %s', async query => {
        expect((await consultar(`/api/colectivos/${colectivo.id}/proyectos${query}`)).status).toBe(400);
        expect(modelos.proyectos.find).not.toHaveBeenCalled();
    });

    test('OpenAPI distingue texto requerido en el buscador y opcional en listado por colectivo', () => {
        const paths = generarSwagger().paths;
        const publico = paths['/api/proyectos/buscador'].get;
        const propio = paths['/api/colectivos/{colectivoId}/proyectos'].get;
        expect(publico.parameters.find(p => p.name === 'q').required).toBe(true);
        expect(propio.parameters.find(p => p.name === 'q').required).toBe(false);
        expect(publico.responses['400']).toBeDefined();
        expect(publico.parameters.find(p => p.name === 'colaboradorId').required).toBe(false);
        expect(publico.responses['200'].content['application/json'].schema.anyOf[0].items.$ref).toBe('#/components/schemas/ProyectoBusquedaRespuesta');
        expect(propio.responses['200'].content['application/json'].schema.items.$ref).toBe('#/components/schemas/ProyectoRespuesta');
    });
});

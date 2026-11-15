import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { serialize, deserialize } from 'node:v8';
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
import { generarSwagger } from '../../config/swagger.js';
import '../../docs/ProyectoDocs.js';

// Colección en memoria con el subconjunto de Mongo que usan las consultas paginadas.
const copiar = dato => deserialize(serialize(dato));
function valores(dato, ruta) {
    if (Array.isArray(dato)) return dato.flatMap(item => valores(item, ruta));
    if (!ruta.length) return [dato];
    return valores(dato?.[ruta[0]], ruta.slice(1));
}
function coincide(doc, filtro) {
    return Object.entries(filtro).every(([campo, condicion]) => {
        if (campo === '$and') return condicion.every(item => coincide(doc, item));
        if (campo === '$or') return condicion.some(item => coincide(doc, item));
        return valores(doc, campo.split('.')).some(valor => condicion instanceof RegExp
            ? typeof valor === 'string' && condicion.test(valor)
            : condicion?.$in ? condicion.$in.includes(valor) : valor === condicion);
    });
}
function ordenar(docs, orden) {
    return [...docs].sort((a, b) => {
        for (const [campo, sentido] of Object.entries(orden)) {
            if (a[campo] < b[campo]) return -sentido;
            if (a[campo] > b[campo]) return sentido;
        }
        return 0;
    });
}
function modeloControlado() {
    const documentos = new Map();
    return {
        documentos,
        updateOne: async ({ _id }, { $set }) => documentos.set(_id, copiar({ _id, ...$set })),
        findById: id => ({ lean: async () => copiar(documentos.get(id) ?? null) }),
        countDocuments: jest.fn(async (filtro = {}) => [...documentos.values()].filter(doc => coincide(doc, filtro)).length),
        find: jest.fn((filtro = {}) => {
            let docs = [...documentos.values()].filter(doc => coincide(doc, filtro));
            const consulta = {
                select: () => consulta,
                sort: orden => { docs = ordenar(docs, orden); return consulta; },
                skip: cantidad => { docs = docs.slice(cantidad); return consulta; },
                limit: cantidad => { docs = docs.slice(0, cantidad); return consulta; },
                lean: async () => copiar(docs),
            };
            return consulta;
        }),
    };
}

describe('Paginación del catálogo de proyectos', () => {
    let server, modelos, proyectosCreados, cargarEnProyectos;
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

    beforeEach(async () => {
        modelos = { colectivos: modeloControlado(), proyectos: modeloControlado() };
        const colectivos = new ColectivoRepository(modelos.colectivos);
        const colectivo = new Colectivo({ nombre: 'Red Sur', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        await colectivos.save(colectivo);
        const react = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        const proyectos = new ProyectoRepository(colectivos, { buscarPorCodigo: async () => react }, modelos.proyectos);

        // Cinco proyectos con fechas de alta distintas: "Proyecto 1" es el más antiguo.
        proyectosCreados = [];
        for (let numero = 1; numero <= 5; numero++) {
            const proyecto = new Proyecto({ colectivo, titulo: `Proyecto ${numero}`, descripcion: numero % 2 ? 'Huerta comunitaria' : 'Banco de alimentos', fechaLimite: new Date(Date.now() + 86400000) });
            proyecto.agregarPerfil(new Perfil({ proyecto, nombre: 'Desarrollo', descripcion: 'Desarrollo de interfaces',
                unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'],
                habilidadesRequeridas: [react], habilidadesOpcionales: [] }));
            await proyectos.save(proyecto);
            modelos.proyectos.documentos.get(proyecto.id).fechaAlta = new Date(Date.UTC(2026, 0, numero));
            proyectosCreados.push(proyecto);
        }

        cargarEnProyectos = jest.fn(async () => {});
        const proyectoService = new ProyectoService(proyectos, new ColectivoService(colectivos), null, null, { cargarEnProyectos });
        const app = express();
        app.use('/api', crearRoutes({ proyectoService }, autenticarDePrueba));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    });
    afterEach(async () => { if (server?.listening) await new Promise(resolve => server.close(resolve)); });

    const titulos = respuesta => respuesta.body.items.map(p => p.titulo);

    test('devuelve la página pedida, más recientes primero, con el total de resultados', async () => {
        const respuesta = await consultar('/api/proyectos?pagina=2&limite=2');
        expect(respuesta.status).toBe(200);
        expect(titulos(respuesta)).toEqual(['Proyecto 3', 'Proyecto 2']);
        expect(respuesta.body).toMatchObject({ total: 5, pagina: 2, limite: 2, totalPaginas: 3 });
    });

    test('la última página puede venir incompleta y una posterior viene vacía', async () => {
        expect(titulos(await consultar('/api/proyectos?pagina=3&limite=2'))).toEqual(['Proyecto 1']);
        const fuera = await consultar('/api/proyectos?pagina=9&limite=2');
        expect(fuera.status).toBe(200);
        expect(fuera.body).toMatchObject({ items: [], total: 5, totalPaginas: 3 });
    });

    test('respeta orden=antiguos y usa 12 por página si no se indica limite', async () => {
        const respuesta = await consultar('/api/proyectos?pagina=1&orden=antiguos');
        expect(titulos(respuesta)).toEqual(['Proyecto 1', 'Proyecto 2', 'Proyecto 3', 'Proyecto 4', 'Proyecto 5']);
        expect(respuesta.body).toMatchObject({ limite: 12, totalPaginas: 1 });
    });

    test('solo carga postulaciones de los proyectos de la página', async () => {
        await consultar('/api/proyectos?pagina=1&limite=2');
        expect(cargarEnProyectos).toHaveBeenCalledTimes(1);
        expect(cargarEnProyectos.mock.calls[0][0].map(p => p.titulo)).toEqual(['Proyecto 5', 'Proyecto 4']);
    });

    test('el buscador pagina sobre los resultados del texto', async () => {
        const respuesta = await consultar('/api/proyectos/buscador?q=huerta&pagina=1&limite=2');
        expect(respuesta.status).toBe(200);
        expect(titulos(respuesta)).toEqual(['Proyecto 5', 'Proyecto 3']);
        expect(respuesta.body).toMatchObject({ total: 3, totalPaginas: 2 });
    });

    test('el buscador con texto vacío devuelve una página vacía', async () => {
        const respuesta = await consultar('/api/proyectos/buscador?q=%20&pagina=1');
        expect(respuesta.body).toEqual({ items: [], total: 0, pagina: 1, limite: 12, totalPaginas: 0 });
        expect(modelos.proyectos.find).not.toHaveBeenCalled();
    });

    test('sin pagina ni limite conserva la respuesta como array completo', async () => {
        const respuesta = await consultar('/api/proyectos');
        expect(Array.isArray(respuesta.body)).toBe(true);
        expect(respuesta.body).toHaveLength(5);
        expect(modelos.proyectos.countDocuments).not.toHaveBeenCalled();
    });

    test.each(['pagina=0', 'pagina=-1', 'pagina=1.5', 'pagina=abc', 'limite=0', 'limite=51', 'pagina=1&pagina=2'])(
        'rechaza %s sin consultar la base', async query => {
            expect((await consultar(`/api/proyectos?${query}`)).status).toBe(400);
            expect((await consultar(`/api/proyectos/buscador?q=huerta&${query}`)).status).toBe(400);
            expect(modelos.proyectos.find).not.toHaveBeenCalled();
        });

    test('OpenAPI documenta pagina, limite y la respuesta paginada', () => {
        const doc = generarSwagger();
        for (const ruta of ['/api/proyectos', '/api/proyectos/buscador', '/api/proyectos/compatibles']) {
            const operacion = doc.paths[ruta].get;
            expect(operacion.parameters.map(p => p.name)).toEqual(expect.arrayContaining(['pagina', 'limite']));
            expect(operacion.description).toContain('Paginación opcional');
        }
        expect(doc.components.schemas.PaginaProyectosBusqueda.properties.items.items.$ref).toBe('#/components/schemas/ProyectoBusquedaRespuesta');
        expect(doc.components.schemas.PaginaProyectosCompatibles.properties.items.items.$ref).toBe('#/components/schemas/ProyectoCompatibleRespuesta');
    });
});

describe('Paginación de proyectos compatibles', () => {
    test('pasa las habilidades del colaborador y la página al repositorio', async () => {
        const react = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        const colaborador = { id: 'c1', habilidades: [react] };
        const repositorio = { findFiltradosPaginados: jest.fn(async () => ({ proyectos: [], total: 7 })) };
        const service = new ProyectoService(repositorio, null, null, { obtenerColaboradorPorId: async () => colaborador }, { cargarEnProyectos: async () => {} });

        const pagina = await service.buscarPaginaPorHabilidadesDeColaborador('c1', { q: 'mapa', orden: 'antiguos' }, { pagina: 2, limite: 3 });

        expect(repositorio.findFiltradosPaginados).toHaveBeenCalledWith({ q: 'mapa', orden: 'antiguos' }, ['react'], { pagina: 2, limite: 3 });
        expect(pagina).toEqual({ resultados: [], total: 7 });
    });

    test('un colaborador sin habilidades recibe una página vacía sin consultar proyectos', async () => {
        const model = { find: jest.fn(), countDocuments: jest.fn() };
        const repositorio = new ProyectoRepository(null, null, model);
        expect(await repositorio.findFiltradosPaginados({}, [], { pagina: 1, limite: 12 })).toEqual({ proyectos: [], total: 0 });
        expect(model.find).not.toHaveBeenCalled();
    });
});

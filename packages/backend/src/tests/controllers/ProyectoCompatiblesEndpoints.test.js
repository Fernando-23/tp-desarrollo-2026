import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { randomUUID } from 'node:crypto';
import { serialize, deserialize } from 'node:v8';
import express from 'express';
import { crearRoutes } from '../../routes/index.js';
import { autenticarDePrueba } from '../helpers/auth.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { ColaboradorService } from '../../services/ColaboradorService.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { generarSwagger } from '../../config/swagger.js';
import '../../docs/ProyectoDocs.js';

// HTTP, servicios, repositorio y DTO reales; colección controlada sin Mongo ni proveedores.
const copiar = dato => deserialize(serialize(dato));
function valores(dato, ruta) {
    if (!ruta.length) return [dato];
    if (Array.isArray(dato)) return dato.flatMap(item => valores(item, ruta));
    return valores(dato?.[ruta[0]], ruta.slice(1));
}
function compara(valor, condicion) {
    if (condicion instanceof RegExp) return (Array.isArray(valor) ? valor : [valor]).some(v => typeof v === 'string' && condicion.test(v));
    if (!condicion || typeof condicion !== 'object') return valor === condicion;
    if (Object.keys(condicion).some(key => !key.startsWith('$'))) return coincide(valor, condicion);
    return Object.entries(condicion).every(([operador, esperado]) => {
        if (operador === '$ne') return valor !== esperado;
        if (operador === '$nin') return (Array.isArray(valor) ? valor : [valor]).every(v => !esperado.includes(v));
        if (operador === '$in') return (Array.isArray(valor) ? valor : [valor]).some(v => esperado.includes(v));
        if (operador === '$not') return !compara(valor, esperado);
        if (operador === '$elemMatch') return Array.isArray(valor) && valor.some(v => compara(v, esperado));
        throw new Error(`Operador de prueba no contemplado: ${operador}`);
    });
}
function coincide(doc, filtro) {
    return Object.entries(filtro).every(([campo, condicion]) => campo === '$or'
        ? condicion.some(opcion => coincide(doc, opcion))
        : valores(doc, campo.split('.')).some(valor => compara(valor, condicion)));
}

describe('Proyectos compatibles con texto opcional', () => {
    let server, persona, model, cargarEnProyectos, esperados, aceptada, total, parcial, varios, separados, documentos;
    const react = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
    const node = new Habilidad({ codigo: 'node.js', titulo: 'Node.js', descripcion: 'Backend' });
    const css = new Habilidad({ codigo: 'css', titulo: 'CSS', descripcion: 'Estilos' });
    const consultar = path => new Promise((resolve, reject) => {
        const req = request({ hostname: '127.0.0.1', port: server.address().port, path }, res => {
            let contenido = '';
            res.setEncoding('utf8');
            res.on('data', parte => { contenido += parte; });
            res.on('error', reject);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(contenido) }); }
                catch (error) { reject(error); }
            });
        });
        req.on('error', reject);
        req.end();
    });
    const buscar = q => consultar(`/api/proyectos/compatibles?colaboradorId=${persona.id}${q === undefined ? '' : `&q=${encodeURIComponent(q)}`}`);

    beforeEach(async () => {
        documentos = new Map();
        model = {
            updateOne: jest.fn(async ({ _id }, { $set }) => documentos.set(_id, copiar({ _id, ...$set }))),
            find: jest.fn((filtro = {}) => ({ lean: async () => copiar([...documentos.values()].filter(doc => coincide(doc, filtro))) })),
        };
        const colectivo = new Colectivo({ nombre: 'Red Sur (UTN)', descripcion: 'Comunidad', tipo: new TipoColectivo({ nombre: 'ong' }) });
        const catalogo = new Map([react, node, css].map(h => [h.codigo, h]));
        const proyectos = new ProyectoRepository({
            findById: async id => id === colectivo.id ? colectivo : null,
            findIdsByNombre: async regex => regex.test(colectivo.nombre) ? [colectivo.id] : [],
        }, { buscarPorCodigo: async codigo => catalogo.get(codigo) }, model);
        persona = new PersonaColaboradora({ nombreFantasia: 'Ana', habilidades: [react], aceptaMensajeriaInterna: false });
        const crear = (titulo, requeridas, cambios = {}) => {
            const proyecto = new Proyecto({ titulo, descripcion: 'Coordina aportes del barrio', colectivo,
                fechaLimite: new Date(Date.now() + 86400000), ...cambios });
            for (const habilidadesRequeridas of requeridas) proyecto.agregarPerfil(new Perfil({ proyecto,
                nombre: 'Desarrollo', descripcion: 'Desarrollo para la comunidad', cantidadHoras: 8, unidadCompromiso: 'HORAS_MENSUALES',
                modalidadesColaboracion: ['GRATUITA'], habilidadesRequeridas, habilidadesOpcionales: [css], limiteColaboraciones: 1 }));
            return proyecto;
        };
        total = crear('Mapa [solidario]', [[react]]);
        aceptada = total.perfiles[0].postular(persona, { esAnonima: true }).aceptar();
        parcial = crear('Mapa parcial', [[react, node]]);
        const ninguno = crear('Mapa sin coincidencias', [[css]]);
        varios = crear('Otro proyecto compatible', [[css, node], [react]]);
        separados = crear('Mapa perfiles separados', [[react, node], [css]]);
        const cerrado = crear('Mapa cerrado', [[react]]);
        cerrado.cerrar();
        const deshabilitado = crear('Búsqueda deshabilitada', [[react]], { busquedaAbierta: false });
        const vencido = crear('Búsqueda vencida', [[react]], { busquedaAbiertaHasta: '2020-01-01T00:00:00Z' });
        const sinPerfiles = crear('Mapa sin perfiles', []);
        for (const proyecto of [total, parcial, ninguno, varios, separados, cerrado, deshabilitado, vencido, sinPerfiles]) await proyectos.save(proyecto);
        esperados = [total, parcial, varios, separados, deshabilitado, vencido].map(p => p.id);
        model.updateOne.mockClear();
        cargarEnProyectos = jest.fn(async encontrados => {
            for (const proyecto of encontrados) for (const perfil of proyecto.perfiles) perfil.postulaciones = perfil.id === total.perfiles[0].id ? [aceptada] : [];
        });
        const colaboradorService = new ColaboradorService({ findById: async id => id === persona.id ? persona : null });
        const proyectoService = new ProyectoService(proyectos, null, null, colaboradorService, { cargarEnProyectos });
        const app = express();
        app.use('/api', crearRoutes({ proyectoService }, autenticarDePrueba));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    });
    afterEach(async () => {
        if (server?.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    });

    test('incluye coincidencias totales y parciales y mantiene apertura/cupo/mensajería independientes', async () => {
        const resultado = await buscar();
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual(esperados);
        expect(resultado.body[0].perfiles[0].postulacionesAceptadas).toEqual([expect.objectContaining({ id: aceptada.id, personaId: null, esAnonima: true })]);
        expect(resultado.body[0].perfiles[0].coincidencia).toEqual({ nivel: 'TOTAL', cantidadRequeridas: 1, cantidadCoincidentes: 1, habilidadesFaltantes: [] });
        expect(resultado.body[1].perfiles[0].coincidencia).toEqual({ nivel: 'PARCIAL', cantidadRequeridas: 2, cantidadCoincidentes: 1, habilidadesFaltantes: [{ codigo: 'node.js', titulo: 'Node.js' }] });
        expect(resultado.body[2].perfiles).toHaveLength(2);
        expect(resultado.body[2].perfiles.map(p => p.coincidencia?.nivel ?? null)).toEqual([null, 'TOTAL']);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('evalúa perfiles sin sumar sus requeridas y devuelve cada proyecto una sola vez', async () => {
        persona.habilidades = [react, css];
        const resultado = await buscar('perfiles separados');
        expect(resultado.body.map(p => p.id)).toEqual([separados.id]);
        expect(resultado.body[0].perfiles.map(p => p.coincidencia.nivel)).toEqual(['PARCIAL', 'TOTAL']);
        expect(resultado.body[0].perfiles[0].coincidencia.habilidadesFaltantes).toEqual([{ codigo: 'node.js', titulo: 'Node.js' }]);
    });

    test('el catálogo conserva su respuesta general sin coincidencias personalizadas', async () => {
        const resultado = await consultar('/api/proyectos');
        expect(resultado.status).toBe(200);
        expect(resultado.body.every(p => p.perfiles.every(perfil => !Object.hasOwn(perfil, 'coincidencia')))).toBe(true);
        expect(resultado.body.find(p => p.id === total.id).perfiles[0].postulacionesAceptadas[0].personaId).toBeNull();
    });

    test.each(['Mapa', '[solidario]', '  SOLIDARIO  '])('texto %s se combina con compatibilidad', async texto => {
        expect((await buscar(texto)).body.map(p => p.id)).toEqual(texto === 'Mapa' ? [total.id, parcial.id, separados.id] : [total.id]);
        const filtro = model.find.mock.calls[0][0];
        expect(filtro).toMatchObject({ estado: { $ne: 'CERRADO' }, perfiles: { $elemMatch: expect.any(Object) }, $or: expect.any(Array) });
        expect(cargarEnProyectos).toHaveBeenCalledTimes(1);
    });

    test.each(['barrio', 'Red Sur (UTN)', 'react', 'css'])('conserva campos del buscador general: %s', async texto => {
        expect((await buscar(texto)).body.map(p => p.id)).toEqual(esperados);
    });

    test.each(['.*', '^Mapa$', 'nodeXjs', 'sin coincidencias'])('trata %s literalmente y admite cero resultados', async texto => {
        expect(await buscar(texto)).toEqual({ status: 200, body: [] });
    });

    test.each(['', '   '])('texto vacío %p equivale a todos los compatibles', async texto => {
        expect((await buscar(texto)).body.map(p => p.id)).toEqual(esperados);
    });

    test('sin habilidades devuelve [] y cada consulta utiliza habilidades vigentes', async () => {
        persona.habilidades = [];
        expect(await buscar()).toEqual({ status: 200, body: [] });
        expect(model.find).not.toHaveBeenCalled();
        persona.habilidades = [react, node];
        const resultado = await buscar('parcial');
        expect(resultado.body).toHaveLength(1);
        expect(resultado.body[0].perfiles[0].coincidencia.nivel).toBe('TOTAL');
    });

    test.each(['', '?colaboradorId=mal', '?colaboradorId[valor]=otro', '?q=Mapa'])('rechaza parámetros inválidos %s', async query => {
        expect((await consultar(`/api/proyectos/compatibles${query}`)).status).toBe(400);
        expect(model.find).not.toHaveBeenCalled();
    });

    test.each(['&q=Mapa&q=Otro', '&q[texto]=Mapa', '&otro=valor', '&colaboradorId=otro'])('rechaza parámetros repetidos o desconocidos %s', async query => {
        expect((await consultar(`/api/proyectos/compatibles?colaboradorId=${persona.id}${query}`)).status).toBe(400);
        expect(model.find).not.toHaveBeenCalled();
    });

    test('mantiene 404 para colaborador inexistente y acceso público al endpoint', async () => {
        expect((await consultar(`/api/proyectos/compatibles?colaboradorId=${randomUUID()}`)).status).toBe(404);
        expect(model.find).not.toHaveBeenCalled();
        expect((await buscar()).status).toBe(200);
    });

    test('Swagger declara q opcional y la respuesta con coincidencias totales y parciales', () => {
        const doc = generarSwagger();
        const operacion = doc.paths['/api/proyectos/compatibles'].get;
        expect(operacion.parameters.find(p => p.name === 'q').required).toBe(false);
        expect(operacion.description).toContain('al menos una habilidad requerida');
        expect(operacion.responses['200'].content['application/json'].schema.items.$ref).toBe('#/components/schemas/ProyectoCompatibleRespuesta');
        expect(doc.components.schemas.CoincidenciaPerfil.properties.nivel.enum).toEqual(['TOTAL', 'PARCIAL']);
    });
});

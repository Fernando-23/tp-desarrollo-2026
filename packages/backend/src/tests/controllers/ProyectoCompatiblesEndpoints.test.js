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
    if (!condicion || typeof condicion !== 'object') return condicion === null ? valor == null : Array.isArray(valor) ? valor.includes(condicion) : valor === condicion;
    if (Object.keys(condicion).some(key => !key.startsWith('$'))) return coincide(valor, condicion);
    return Object.entries(condicion).every(([operador, esperado]) => {
        if (operador === '$ne') return valor !== esperado;
        if (operador === '$gt') return valor > esperado;
        if (operador === '$and') return esperado.every(filtro => coincide(valor, filtro));
        if (operador === '$nin') return (Array.isArray(valor) ? valor : [valor]).every(v => !esperado.includes(v));
        if (operador === '$in') return (Array.isArray(valor) ? valor : [valor]).some(v => esperado.includes(v));
        if (operador === '$not') return !compara(valor, esperado);
        if (operador === '$elemMatch') return Array.isArray(valor) && valor.some(v => compara(v, esperado));
        throw new Error(`Operador de prueba no contemplado: ${operador}`);
    });
}
function coincide(doc, filtro) {
    return Object.entries(filtro).every(([campo, condicion]) => campo === '$and' ? condicion.every(opcion => coincide(doc, opcion)) : campo === '$or'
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
            find: jest.fn((filtro = {}) => {
                let orden;
                const consulta = {
                    sort: valor => { orden = valor; return consulta; },
                    lean: async () => {
                        const encontrados = [...documentos.values()].filter(doc => coincide(doc, filtro));
                        if (orden) encontrados.sort((a, b) => (a.fechaAlta - b.fechaAlta) * orden.fechaAlta || a._id.localeCompare(b._id));
                        return copiar(encontrados);
                    },
                };
                return consulta;
            }),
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
        const vencido = crear('Búsqueda vencida', [[react]]);
        vencido.busquedaAbiertaHasta = new Date('2020-01-01T00:00:00Z');
        const sinPerfiles = crear('Mapa sin perfiles', []);
        for (const proyecto of [total, parcial, ninguno, varios, separados, cerrado, deshabilitado, vencido, sinPerfiles]) await proyectos.save(proyecto);
        esperados = [total, parcial, varios, separados, deshabilitado, vencido].map(p => p.id);
        model.updateOne.mockClear();
        cargarEnProyectos = jest.fn(async encontrados => {
            for (const proyecto of encontrados) for (const perfil of proyecto.perfiles) perfil.postulaciones = perfil.id === total.perfiles[0].id ? [aceptada] : [];
        });
        const colaboradorService = new ColaboradorService({ findById: async id => id === persona.id ? persona : null });
        const proyectoService = new ProyectoService(proyectos, null, { buscarPorCodigo: async codigo => catalogo.get(codigo) }, colaboradorService, { cargarEnProyectos });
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

    test.each(['/api/proyectos?', '/api/proyectos/buscador?q=Mapa&'])('evalúa %s sin excluir proyectos cerrados, perfiles sin coincidencia ni proyectos sin perfiles', async ruta => {
        const general = await consultar(ruta);
        const evaluado = await consultar(`${ruta}colaboradorId=${persona.id}`);
        expect(evaluado.status).toBe(200);
        expect(evaluado.body.map(p => p.id)).toEqual(general.body.map(p => p.id));
        expect(evaluado.body.find(p => p.id === total.id).perfiles[0]).toMatchObject({
            cantidadHoras: 8, unidadCompromiso: 'HORAS_MENSUALES', modalidadesColaboracion: ['GRATUITA'],
            cuposDisponibles: 0, coincidencia: { nivel: 'TOTAL' },
            postulacionesAceptadas: [{ personaId: null, personaPublica: null, esAnonima: true }],
        });
        expect(evaluado.body.find(p => p.id === parcial.id).perfiles[0].coincidencia).toMatchObject({
            nivel: 'PARCIAL', habilidadesFaltantes: [{ codigo: 'node.js', titulo: 'Node.js' }],
        });
        expect(evaluado.body.find(p => p.titulo === 'Mapa sin coincidencias').perfiles[0].coincidencia).toBeNull();
        expect(evaluado.body.find(p => p.titulo === 'Mapa cerrado')).toBeDefined();
        expect(evaluado.body.find(p => p.titulo === 'Mapa sin perfiles').perfiles).toEqual([]);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('la evaluación usa las habilidades vigentes incluso sin habilidades y conserva el catálogo', async () => {
        const ruta = `/api/proyectos?colaboradorId=${persona.id}`;
        const inicial = await consultar(ruta);
        persona.habilidades = [];
        const sinHabilidades = await consultar(ruta);
        expect(sinHabilidades.body.map(p => p.id)).toEqual(inicial.body.map(p => p.id));
        expect(sinHabilidades.body.every(p => p.perfiles.every(perfil => perfil.coincidencia === null))).toBe(true);
        expect((await buscar()).body).toEqual([]);
    });

    test.each(['/api/proyectos?', '/api/proyectos/buscador?q=Mapa&'])('los perfiles visibles de %s cumplen los filtros aunque no sean compatibles', async ruta => {
        const respuesta = await consultar(`${ruta}colaboradorId=${persona.id}&habilidades=css&modalidad=GRATUITA&abiertos=1`);
        expect(respuesta.status).toBe(200);
        const separado = respuesta.body.find(p => p.id === separados.id);
        expect(separado.perfilesCoincidentes).toEqual([separados.perfiles[1].id]);
        expect(separado.perfiles[1].coincidencia).toBeNull();
        expect(separado.perfiles).toHaveLength(2);
        const publico = await consultar(`${ruta}habilidades=css&modalidad=GRATUITA&abiertos=1`);
        expect(publico.body.find(p => p.id === separados.id).perfilesCoincidentes).toEqual(separado.perfilesCoincidentes);
        expect(publico.body.every(p => p.perfiles.every(perfil => !Object.hasOwn(perfil, 'coincidencia')))).toBe(true);
        const compatible = await consultar(`/api/proyectos/compatibles?colaboradorId=${persona.id}&habilidades=css&modalidad=GRATUITA&abiertos=1`);
        expect(compatible.body.map(p => p.id)).not.toContain(separados.id);
    });

    test.each(['/api/proyectos?', '/api/proyectos/buscador?q=Mapa&'])('valida el contexto opcional de %s y no confunde un error con falta de coincidencia', async ruta => {
        for (const query of ['colaboradorId=mal', `colaboradorId=${persona.id}&colaboradorId=${persona.id}`, 'colaboradorId[valor]=otro']) {
            expect((await consultar(ruta + query)).status).toBe(400);
        }
        expect(model.find).not.toHaveBeenCalled();
        expect((await consultar(`${ruta}colaboradorId=${randomUUID()}`)).status).toBe(404);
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
        expect(operacion.responses['200'].content['application/json'].schema.anyOf[0].items.$ref).toBe('#/components/schemas/ProyectoCompatibleRespuesta');
        expect(doc.components.schemas.CoincidenciaPerfil.properties.nivel.enum).toEqual(['TOTAL', 'PARCIAL']);
        expect(operacion.parameters.map(p => p.name)).toEqual(expect.arrayContaining(['habilidades', 'modalidad', 'orden', 'abiertos']));
    });

    test.each([
        '/api/proyectos?', '/api/proyectos/buscador?q=Mapa&',
        () => `/api/proyectos/compatibles?colaboradorId=${persona.id}&`,
    ])('habilidades y modalidad deben coincidir en el mismo perfil (%p)', async ruta => {
        documentos.get(separados.id).perfiles[0].modalidadesColaboracion = ['CON_INCENTIVO_ECONOMICO'];
        const respuesta = await consultar(`${typeof ruta === 'function' ? ruta() : ruta}habilidades=react&modalidad=GRATUITA&abiertos=1&orden=recientes`);
        expect(respuesta.status).toBe(200);
        expect(respuesta.body.map(p => p.id)).toEqual(expect.arrayContaining([total.id, parcial.id]));
        expect(respuesta.body.map(p => p.id)).not.toContain(separados.id);
        expect(model.updateOne).not.toHaveBeenCalled();
        const aceptadas = respuesta.body.find(p => p.id === total.id).perfiles[0].postulacionesAceptadas;
        expect(aceptadas[0]).toMatchObject({ id: aceptada.id, personaId: null, esAnonima: true });
    });

    test('habilidades seleccionadas usan OR sobre requeridas, sin contar las opcionales', async () => {
        const soloCss = await consultar('/api/proyectos?habilidades=css&abiertos=1');
        expect(soloCss.status).toBe(200);
        expect(soloCss.body.map(p => p.id)).not.toContain(total.id);
        const combinadas = await consultar('/api/proyectos?habilidades=css&habilidades=react&habilidades=react&abiertos=1');
        expect(combinadas.status).toBe(200);
        expect(combinadas.body.map(p => p.id)).toContain(total.id);
        expect(combinadas.body).toHaveLength(new Set(combinadas.body.map(p => p.id)).size);
    });

    test('compatibilidad y filtros manuales seleccionan perfiles para las tarjetas sin cambiar su evaluación', async () => {
        persona.habilidades = [react, css];
        documentos.get(separados.id).perfiles[0].modalidadesColaboracion = ['CON_INCENTIVO_ECONOMICO'];
        const ruta = `/api/proyectos/compatibles?colaboradorId=${persona.id}&q=perfiles%20separados&habilidades=react&modalidad=CON_INCENTIVO_ECONOMICO`;
        const resultado = await consultar(ruta);
        expect(resultado.status).toBe(200);
        expect(resultado.body).toHaveLength(1);
        expect(resultado.body[0].perfilesCoincidentes).toEqual([separados.perfiles[0].id]);
        expect(resultado.body[0].perfiles.map(p => p.coincidencia.nivel)).toEqual(['PARCIAL', 'TOTAL']);
        // React está en un perfil y CSS en otro: no deben combinarse entre ellos.
        persona.habilidades = [react];
        const cruzadas = await consultar(`/api/proyectos/compatibles?colaboradorId=${persona.id}&q=perfiles%20separados&habilidades=css`);
        expect(cruzadas).toEqual({ status: 200, body: [] });
    });

    test.each(['recientes', 'antiguos'])('ordena por fecha y desempata por ID (%s)', async orden => {
        [...documentos.values()].forEach((doc, index) => { doc.fechaAlta = new Date(2026, 0, Math.floor(index / 2) + 1); });
        const respuesta = await consultar(`/api/proyectos?orden=${orden}`);
        expect(respuesta.status).toBe(200);
        const esperadas = [...documentos.values()].sort((a, b) => (a.fechaAlta - b.fechaAlta) * (orden === 'recientes' ? -1 : 1) || a._id.localeCompare(b._id));
        expect(respuesta.body.map(p => p.id)).toEqual(esperadas.map(p => p._id));
    });

    test('apertura admite documentos antiguos y excluye búsquedas vencidas, deshabilitadas y proyectos cerrados', async () => {
        delete documentos.get(total.id).busquedaAbierta;
        delete documentos.get(total.id).busquedaAbiertaHasta;
        const respuesta = await consultar(`/api/proyectos/compatibles?colaboradorId=${persona.id}&abiertos=1`);
        expect(respuesta.status).toBe(200);
        expect(respuesta.body.map(p => p.id).sort()).toEqual([total.id, parcial.id, varios.id, separados.id].sort());
    });

    test.each(['modalidad=INVALIDA', 'modalidad=GRATUITA&modalidad=GRATUITA', 'orden=otro', 'orden=recientes&orden=antiguos', 'habilidades=', 'habilidades[valor]=react', 'abiertos=true', 'abiertos=1&abiertos=0'])('rechaza filtros inválidos %s', async query => {
        for (const ruta of ['/api/proyectos?', '/api/proyectos/buscador?q=Mapa&', `/api/proyectos/compatibles?colaboradorId=${persona.id}&`]) {
            expect((await consultar(ruta + query)).status).toBe(400);
        }
        expect(model.find).not.toHaveBeenCalled();
    });

    test('informa habilidad inexistente y devuelve vacío para combinaciones válidas sin resultados', async () => {
        expect((await consultar('/api/proyectos?habilidades=inexistente')).status).toBe(404);
        expect(model.find).not.toHaveBeenCalled();
        expect(await consultar('/api/proyectos?modalidad=CON_POSIBILIDAD_CONTRATACION&abiertos=1')).toEqual({ status: 200, body: [] });
    });
    test('apertura del perfil se combina con modalidad y habilidades en el mismo perfil', async () => {
        documentos.get(total.id).perfiles[0].busquedaAbierta = false;
        documentos.get(separados.id).perfiles[0].busquedaAbierta = false;
        const abiertos = await consultar(`/api/proyectos/compatibles?colaboradorId=${persona.id}&abiertos=1&modalidad=GRATUITA`);
        expect(abiertos.body.map(p => p.id)).not.toContain(total.id);
        expect(abiertos.body.map(p => p.id)).not.toContain(separados.id);
        expect(abiertos.body.map(p => p.id)).toContain(parcial.id);
        const todos = await consultar(`/api/proyectos/compatibles?colaboradorId=${persona.id}&orden=recientes`);
        expect(todos.body.map(p => p.id)).toContain(total.id);
        expect(todos.body.find(p => p.id === total.id).perfiles[0].busquedaAbierta).toBe(false);
    });

});

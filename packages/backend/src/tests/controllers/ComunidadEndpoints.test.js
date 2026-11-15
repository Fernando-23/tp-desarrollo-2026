import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { randomUUID } from 'node:crypto';
import { serialize, deserialize } from 'node:v8';
import express from 'express';
import cookieParser from 'cookie-parser';
import { autenticarDePrueba, cookieDelDuenioDeRuta, cookieDeColectivo } from '../helpers/auth.js';
import { crearRoutes } from '../../routes/index.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { ColaboradorService } from '../../services/ColaboradorService.js';
import { PostulacionService } from '../../services/PostulacionService.js';
import { ProyectoRepository } from '../../repositories/ProyectoRepository.js';
import { ColaboradorRepository } from '../../repositories/ColaboradorRepository.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { ColectivoNotFoundError } from '../../domain/errors/ColectivoErrors.js';
import { colaboradorResponseSchema, colaboradorCompatibleResponseSchema } from '../../schemas/ColaboradorSchema.js';
import { generarSwagger } from '../../config/swagger.js';
import '../../docs/ProyectoDocs.js';
import '../../docs/ColaboradorDocs.js';

// Transporte HTTP real; almacenamiento controlado, sin Mongo ni proveedores.
const copiar = dato => deserialize(serialize(dato));
function evaluarExpresion(expresion, doc) {
    if (typeof expresion === 'string' && expresion.startsWith('$')) return doc[expresion.slice(1)];
    if (expresion?.$concat) return expresion.$concat.map(item => evaluarExpresion(item, doc)).join('');
    if (expresion?.$ifNull) {
        const [valor, reemplazo] = expresion.$ifNull;
        return evaluarExpresion(valor, doc) ?? evaluarExpresion(reemplazo, doc);
    }
    return expresion;
}
function coincidePersona(doc, filtro) {
    if (filtro.$or && !filtro.$or.some(condicion => {
        if (condicion.$expr) {
            const { input, regex } = condicion.$expr.$regexMatch;
            return regex.test(evaluarExpresion(input, doc));
        }
        return Object.entries(condicion).every(([campo, regex]) => {
            const valores = campo === 'cuentas.nombreUsuario' ? doc.cuentas.map(c => c.nombreUsuario) : [doc[campo]];
            return valores.some(valor => typeof valor === 'string' && regex.test(valor));
        });
    })) return false;
    if (filtro.habilidades instanceof RegExp) return doc.habilidades.some(codigo => filtro.habilidades.test(codigo));
    if (filtro.habilidades?.$in) return doc.habilidades.some(codigo => filtro.habilidades.$in.includes(codigo));
    return !filtro.habilidades || filtro.habilidades.$all.every(codigo => doc.habilidades.includes(codigo));
}
function modeloControlado(esPersona = false) {
    const documentos = new Map();
    return {
        updateOne: jest.fn(async ({ _id }, { $set }) => documentos.set(_id, copiar({ _id, ...$set }))),
        findById: id => ({ lean: async () => copiar(documentos.get(id) ?? null) }),
        find: jest.fn((filtro = {}) => ({ lean: async () => copiar([...documentos.values()].filter(doc => {
            if (esPersona) return coincidePersona(doc, filtro);
            return !filtro.colectivoId || doc.colectivoId === filtro.colectivoId;
        })) })),
    };
}

describe('Comunidad: contratos HTTP y proyectos por colectivo', () => {
    let server, colectivo, vacio, propio, ajeno, perfil, compatible, incompatible;
    let colectivos, proyectos, personas, modeloPersonas, proyectoRepository, cargarEnProyectos;
    const consultar = (path, cookie = cookieDelDuenioDeRuta(path)) => new Promise((resolve, reject) => {
        const req = request({ hostname: '127.0.0.1', port: server.address().port, path, method: 'GET',
            headers: cookie ? { Cookie: cookie } : {} }, res => {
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

    beforeEach(async () => {
        const crearColectivo = nombre => new Colectivo({ nombre, descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        colectivo = crearColectivo('Propietario');
        vacio = crearColectivo('Sin proyectos');
        const otro = crearColectivo('Otro');
        colectivos = new Map([colectivo, vacio, otro].map(c => [c.id, c]));
        const colectivoService = { obtenerColectivoPorId: async id => {
            if (!colectivos.has(id)) throw new ColectivoNotFoundError(id);
            return colectivos.get(id);
        } };
        const react = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        const js = new Habilidad({ codigo: 'javascript', titulo: 'JavaScript', descripcion: 'Lenguaje' });
        const css = new Habilidad({ codigo: 'css', titulo: 'CSS', descripcion: 'Estilos' });
        const catalogo = new Map([react, js, css].map(h => [h.codigo, h]));
        const habilidadRepository = { buscarPorCodigo: async codigo => catalogo.get(codigo) };
        modeloPersonas = modeloControlado(true);
        personas = new ColaboradorRepository(habilidadRepository, modeloPersonas);
        const colaboradorService = new ColaboradorService(personas, habilidadRepository);
        compatible = new PersonaColaboradora({ nombreFantasia: 'Persona compatible', nombre: 'Ada', apellido: 'Lovelace', presentacion: 'Interfaces [web]', habilidades: [react, js], aceptaMensajeriaInterna: false,
            mediosDeContacto: [{ tipo: 'EMAIL', valor: 'privado@example.com' }], cuentas: [{ nombreUsuario: 'dev', tipo: 'GITHUB' }] });
        incompatible = new PersonaColaboradora({ nombre: 'Persona', apellido: 'Incompatible', habilidades: [react] });
        await personas.save(compatible);
        await personas.save(incompatible);
        proyectoRepository = new ProyectoRepository({ findById: async id => colectivos.get(id) }, habilidadRepository, modeloControlado());
        proyectos = [colectivo, otro].map(propietario => {
            const proyecto = new Proyecto({ titulo: 'Proyecto de prueba', descripcion: 'Una descripción de prueba', colectivo: propietario,
                fechaLimite: new Date(Date.now() + 86400000), enlaceCodigoFuente: 'https://example.com/codigo', enlaceSistemaEnFuncionamiento: 'https://example.com/sistema' });
            proyecto.agregarPerfil(new Perfil({ nombre: 'Desarrollo web', descripcion: 'Un perfil de prueba', proyecto,
                unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'], habilidadesRequeridas: [react, js] }));
            return proyecto;
        });
        [propio, ajeno] = proyectos;
        perfil = propio.perfiles[0];
        const aceptada = perfil.postular(compatible, { esAnonima: true });
        aceptada.aceptar();
        propio.cerrar();
        await Promise.all(proyectos.map(p => proyectoRepository.save(p)));
        cargarEnProyectos = jest.fn(async encontrados => {
            for (const p of encontrados) {
                for (const rol of p.perfiles) rol.postulaciones = rol.id === perfil.id ? [aceptada] : [];
            }
        });
        const postulacionRepository = { cargarEnProyectos, findByProyectoIds: async ids => ids.includes(propio.id) ? [aceptada] : [] };
        const proyectoService = new ProyectoService(proyectoRepository, colectivoService, habilidadRepository, colaboradorService, postulacionRepository);
        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        app.use('/api', crearRoutes({ proyectoService, colectivoService, colaboradorService,
            postulacionService: new PostulacionService(postulacionRepository, proyectoRepository, colectivoService, colaboradorService) }, autenticarDePrueba));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
    });
    afterEach(async () => {
        if (server?.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    });

    test('lista solo proyectos del colectivo, incluidos cerrados y aceptadas anónimas, sin historial de hitos', async () => {
        const resultado = await consultar(`/api/colectivos/${colectivo.id}/proyectos`);
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual([propio.id]);
        expect(resultado.body[0]).toMatchObject({ colectivo: colectivo.nombre, colectivoId: colectivo.id, estado: 'CERRADO' });
        expect(resultado.body[0].perfiles[0].postulacionesAceptadas).toEqual([expect.objectContaining({ personaId: null, esAnonima: true, estado: 'ACEPTADA' })]);
        expect(resultado.body[0]).not.toHaveProperty('hitos');
        expect(cargarEnProyectos).toHaveBeenCalledWith([expect.objectContaining({ id: propio.id })]);
    });

    test('un colectivo existente sin proyectos recibe un array vacío', async () => {
        expect(await consultar(`/api/colectivos/${vacio.id}/proyectos`)).toEqual({ status: 200, body: [] });
    });

    test('un colectivo inexistente recibe 404 antes de consultar sus proyectos', async () => {
        const consulta = jest.spyOn(proyectoRepository, 'findByColectivoId');
        expect((await consultar(`/api/colectivos/${randomUUID()}/proyectos`)).status).toBe(404);
        expect(consulta).not.toHaveBeenCalled();
    });

    test('valida UUID del colectivo antes de consultar repositorios', async () => {
        const consulta = jest.spyOn(proyectoRepository, 'findByColectivoId');
        expect((await consultar('/api/colectivos/no-valido/proyectos')).status).toBe(400);
        expect(consulta).not.toHaveBeenCalled();
    });

    test('el listado general conserva los proyectos de ambos colectivos', async () => {
        const resultado = await consultar('/api/proyectos');
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual([propio.id, ajeno.id]);
    });

    test('el directorio y detalle exponen identidad pública y habilidades completas sin contactos', async () => {
        const listado = await consultar('/api/colaboradores');
        expect(listado.status).toBe(200);
        expect(listado.body).toHaveLength(2);
        for (const persona of listado.body) expect(colaboradorResponseSchema.safeParse(persona).success).toBe(true);
        const individual = await consultar(`/api/colaboradores/${compatible.id}`);
        expect(individual.status).toBe(200);
        expect(individual.body).toMatchObject({ id: compatible.id, nombreFantasia: compatible.nombreFantasia,
            habilidades: [expect.objectContaining({ codigo: 'react', titulo: 'React' }), expect.objectContaining({ codigo: 'javascript', titulo: 'JavaScript' })] });
        expect(individual.body).not.toHaveProperty('mediosDeContacto');
        expect(JSON.stringify(listado.body)).not.toContain('privado@example.com');
        expect(JSON.stringify(individual.body)).not.toContain('privado@example.com');
    });

    test.each([
        ['', 'ambas'], ['?q=%20%20&h=%20', 'ambas'],
        ['?q=ada%20lovelace', 'compatible'], ['?q=Persona%20Incompatible', 'incompatible'],
        ['?q=ADa', 'compatible'], ['?q=LOVELACE', 'compatible'], ['?q=Persona%20compatible', 'compatible'],
        ['?q=DEV', 'compatible'], ['?q=Interfaces%20%5Bweb%5D', 'compatible'], ['?q=%5B', 'compatible'],
        ['?h=JAVASCRIPT', 'compatible'], ['?q=Persona&h=javascript', 'compatible'],
        ['?q=Persona%20Incompatible&h=javascript', 'ninguna'], ['?h=java', 'ninguna'],
        ['?q=.*', 'ninguna'], ['?q=inexistente', 'ninguna'],
    ])('el buscador público combina filtros literales y nombre completo: %s', async (query, esperadas) => {
        const resultado = await consultar(`/api/colaboradores/buscador${query}`, null);
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual(esperadas === 'ambas' ? [compatible.id, incompatible.id]
            : esperadas === 'ninguna' ? [] : [esperadas === 'compatible' ? compatible.id : incompatible.id]);
        expect(resultado.body.every(p => colaboradorResponseSchema.safeParse(p).success)).toBe(true);
        expect(resultado.body.every(p => !Object.hasOwn(p, 'mediosDeContacto'))).toBe(true);
        expect(JSON.stringify(resultado.body)).not.toContain('privado@example.com');
    });

    test('buscar tolera personas sin nombre ni apellido y conserva la búsqueda por cuenta', async () => {
        const soloCuenta = new PersonaColaboradora({ cuentas: [{ tipo: 'GITHUB', nombreUsuario: 'solo-cuenta' }] });
        await personas.save(soloCuenta);
        const resultado = await consultar('/api/colaboradores/buscador?q=solo-cuenta', null);
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual([soloCuenta.id]);
    });

    test.each(['?q=ada&q=lovelace', '?h=react&h=javascript', '?q[nombre]=ada', '?actorId=otra-persona'])('rechaza el filtro inválido %s antes de consultar personas', async query => {
        expect((await consultar(`/api/colaboradores/buscador${query}`, null)).status).toBe(400);
        expect(modeloPersonas.find).not.toHaveBeenCalled();
    });

    test('OpenAPI documenta la búsqueda pública por texto y habilidad sin contactos', () => {
        const operacion = generarSwagger().paths['/api/colaboradores/buscador'].get;
        expect(operacion.parameters.map(p => p.name).sort()).toEqual(['h', 'q']);
        expect(operacion.parameters.every(p => p.required === false)).toBe(true);
        expect(operacion.responses['200'].content['application/json'].schema.items.$ref).toBe('#/components/schemas/PersonaColaboradoraPublica');
        expect(operacion.responses['400']).toBeDefined();
    });

    test('compatibilidad incluye coincidencias totales y parciales sin exigir mensajería ni proyecto abierto', async () => {
        const resultado = await consultar(`/api/proyectos/${propio.id}/perfiles/${perfil.id}/colaboradores-compatibles`, cookieDeColectivo(colectivo.id));
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual([compatible.id, incompatible.id]);
        expect(resultado.body[0].aceptaMensajeriaInterna).toBe(false);
        expect(resultado.body[0]).not.toHaveProperty('mediosDeContacto');
        expect(modeloPersonas.find).toHaveBeenCalledWith({ habilidades: { $in: ['react', 'javascript'] } });
        expect(resultado.body.every(p => colaboradorCompatibleResponseSchema.safeParse(p).success)).toBe(true);
        expect(resultado.body[0].coincidencia).toMatchObject({ nivel: 'TOTAL', cantidadRequeridas: 2, cantidadCoincidentes: 2, habilidadesFaltantes: [], cantidadOpcionalesCoincidentes: 0 });
        expect(resultado.body[1].coincidencia).toEqual({
            nivel: 'PARCIAL', cantidadRequeridas: 2, cantidadCoincidentes: 1,
            habilidadesFaltantes: [{ codigo: 'javascript', titulo: 'JavaScript' }],
            habilidadesCoincidentes: [{ codigo: 'react', titulo: 'React' }],
            habilidadesOpcionalesCoincidentes: [], cantidadOpcionalesCoincidentes: 0,
        });
        expect(JSON.stringify(resultado.body)).not.toMatch(/mediosDeContacto|privado@example.com/);
        const { coincidencia, ...personaPublica } = resultado.body[0];
        expect(colaboradorResponseSchema.safeParse(personaPublica).success).toBe(true);
        expect(coincidencia.habilidadesCoincidentes).toEqual([{ codigo: 'react', titulo: 'React' }, { codigo: 'javascript', titulo: 'JavaScript' }]);
    });

    test('las opcionales se cuentan sin permitir aparecer a quien solo tiene opcionales o no tiene habilidades', async () => {
        const [react, javascript] = perfil.habilidadesRequeridas;
        perfil.habilidadesRequeridas = [react];
        perfil.habilidadesOpcionales = [javascript, javascript];
        await proyectoRepository.save(propio);
        const soloOpcionales = new PersonaColaboradora({ nombreFantasia: 'Solo opcionales', habilidades: [javascript] });
        const sinHabilidades = new PersonaColaboradora({ nombreFantasia: 'Sin habilidades' });
        await personas.save(soloOpcionales);
        await personas.save(sinHabilidades);
        const resultado = await consultar(`/api/proyectos/${propio.id}/perfiles/${perfil.id}/colaboradores-compatibles`, cookieDeColectivo(colectivo.id));
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual([compatible.id, incompatible.id]);
        expect(resultado.body[0].coincidencia).toMatchObject({ nivel: 'TOTAL', cantidadOpcionalesCoincidentes: 1, habilidadesOpcionalesCoincidentes: [{ codigo: 'javascript', titulo: 'JavaScript' }] });
        expect(resultado.body[1].coincidencia).toMatchObject({ nivel: 'TOTAL', cantidadOpcionalesCoincidentes: 0 });
        expect(resultado.body.every(p => colaboradorCompatibleResponseSchema.safeParse(p).success)).toBe(true);
    });

    test('el endpoint devuelve coincidencias ordenadas por nivel y opcionales desde personas desordenadas', async () => {
        const [react, javascript] = perfil.habilidadesRequeridas;
        const css = new Habilidad({ codigo: 'css', titulo: 'CSS', descripcion: 'Estilos' });
        perfil.habilidadesOpcionales = [css];
        await proyectoRepository.save(propio);
        const tero = new PersonaColaboradora({ nombreFantasia: 'Tero', habilidades: [react, css] });
        const calden = new PersonaColaboradora({ nombreFantasia: 'Calden', habilidades: [react, javascript], aceptaMensajeriaInterna: true });
        const yacare = new PersonaColaboradora({ nombreFantasia: 'Yacaré', habilidades: [react, javascript, css], aceptaMensajeriaInterna: true });
        for (const persona of [tero, calden, yacare]) await personas.save(persona);
        const resultado = await consultar(`/api/proyectos/${propio.id}/perfiles/${perfil.id}/colaboradores-compatibles`, cookieDeColectivo(colectivo.id));
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual([yacare.id, calden.id, compatible.id, tero.id, incompatible.id]);
        expect(resultado.body.map(p => [p.coincidencia.nivel, p.coincidencia.cantidadOpcionalesCoincidentes])).toEqual([
            ['TOTAL', 1], ['TOTAL', 0], ['TOTAL', 0], ['PARCIAL', 1], ['PARCIAL', 0],
        ]);
        expect(resultado.body.every(p => colaboradorCompatibleResponseSchema.safeParse(p).success)).toBe(true);
        expect(JSON.stringify(resultado.body)).not.toMatch(/mediosDeContacto|privado@example.com/);
    });

    test.each(['proyecto', 'perfil'])('compatibilidad responde 404 si no existe el %s seleccionado', async faltante => {
        const path = `/api/proyectos/${faltante === 'proyecto' ? randomUUID() : propio.id}/perfiles/${faltante === 'perfil' ? randomUUID() : perfil.id}/colaboradores-compatibles`;
        expect((await consultar(path, cookieDeColectivo(colectivo.id))).status).toBe(404);
    });

    test('la búsqueda de compatibles es solo para el colectivo dueño del proyecto', async () => {
        const path = `/api/proyectos/${propio.id}/perfiles/${perfil.id}/colaboradores-compatibles`;
        expect((await consultar(path, null)).status).toBe(401);
        expect((await consultar(path, cookieDeColectivo(vacio.id))).status).toBe(403);
    });

    test('los contactos de las aceptadas solo los ve el propio colectivo', async () => {
        const path = `/api/colectivos/${colectivo.id}/postulaciones`;
        expect((await consultar(path, null)).status).toBe(401);
        const ajeno = await consultar(path, cookieDeColectivo(vacio.id));
        expect(ajeno.status).toBe(403);
        expect(JSON.stringify(ajeno.body)).not.toContain('privado@example.com');
    });

    test('los contactos se obtienen de una aceptación del colectivo, incluida anónima', async () => {
        const resultado = await consultar(`/api/colectivos/${colectivo.id}/postulaciones`);
        expect(resultado.status).toBe(200);
        expect(resultado.body[0]).toMatchObject({ estado: 'ACEPTADA', esAnonima: true, personaId: compatible.id,
            personaColaboradora: { mediosDeContacto: [expect.objectContaining({ tipo: 'EMAIL', valor: 'privado@example.com' })] } });
        expect((await consultar(`/api/colectivos/${vacio.id}/postulaciones`)).body).toEqual([]);
    });

    test('OpenAPI describe la consulta por colectivo y el contrato real de personas y compatibles', () => {
        const doc = generarSwagger();
        const listado = doc.paths['/api/colectivos/{colectivoId}/proyectos'].get;
        expect(listado.responses['200'].content['application/json'].schema.items.$ref).toBe('#/components/schemas/ProyectoRespuesta');
        expect(listado.responses['400']).toBeDefined();
        expect(listado.responses['404']).toBeDefined();
        const persona = doc.components.schemas.PersonaColaboradoraPublica;
        expect(persona.properties.id).toBeDefined();
        expect(persona.properties.habilidades.items.properties.codigo).toBeDefined();
        expect(persona.properties.mediosDeContacto).toBeUndefined();
        expect(doc.paths['/api/proyectos/{id}/perfiles/{perfilId}/colaboradores-compatibles'].get.responses['200'].content['application/json'].schema.type).toBe('array');
    });
});

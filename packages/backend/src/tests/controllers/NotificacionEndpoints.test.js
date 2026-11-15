import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { randomUUID } from 'node:crypto';
import { serialize, deserialize } from 'node:v8';
import express from 'express';
import cookieParser from 'cookie-parser';
import { autenticarDePrueba, cookieDelDuenioDeRuta } from '../helpers/auth.js';
import { soloColaboradoraPropia, soloColectivoPropio } from '../../middlewares/Autenticacion.js';
import { crearNotificacionRoutes, crearNotificacionesRecibidasRoutes } from '../../routes/NotificacionRoutes.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { NotificacionService } from '../../services/NotificacionService.js';
import { ColectivoService } from '../../services/ColectivoService.js';
import { ColaboradorService } from '../../services/ColaboradorService.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { ReplicacionNotificacionService } from '../../services/ReplicacionNotificacionService.js';
import { NotificacionRepository } from '../../repositories/NotificacionRepository.js';
import { NotificacionModel } from '../../models/NotificacionModel.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { Habilidad } from "../../domain/Habilidad.js";
import { MedioDeContacto } from '../../domain/MedioDeContacto.js';
import { notificacionResponseSchema } from '../../schemas/NotificacionSchema.js';
import { generarSwagger } from '../../config/swagger.js';
import '../../docs/NotificacionDocs.js';

const copiar = value => deserialize(serialize(value));

describe('Invitaciones y bandejas de notificaciones', () => {
    let server, colectivo, otroColectivo, persona, proyecto, perfil, documentos, model, externo, personas, adaptadores;
    const ruta = (id = colectivo.id) => `/api/colectivos/${id}/notificaciones`;
    const body = () => ({ personaId: persona.id, proyectoId: proyecto.id, perfilId: perfil.id, contenido: '  Te invitamos a colaborar.  ' });
    const consultar = (method, path, datos, cookie = cookieDelDuenioDeRuta(path)) => new Promise((resolve, reject) => {
        const contenido = datos === undefined ? undefined : JSON.stringify(datos);
        const req = request({ hostname: '127.0.0.1', port: server.address().port, path, method,
            headers: { ...(cookie ? { Cookie: cookie } : {}),
                ...(contenido === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(contenido) }) },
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
        req.end(contenido);
    });
    beforeEach(async () => {
        colectivo = new Colectivo({ nombre: 'Organización', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        otroColectivo = new Colectivo({ nombre: 'Otra organización', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        persona = new PersonaColaboradora({ nombreFantasia: 'Ana', aceptaMensajeriaInterna: true,
            habilidades: [{ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' }],
        });
        proyecto = new Proyecto({ titulo: 'Proyecto', descripcion: 'Proyecto de prueba', colectivo,
            fechaLimite: new Date(Date.now() + 86400000),
        });
        perfil = new Perfil({ nombre: 'Frontend', descripcion: 'Interfaces web', proyecto,
            unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'],
            habilidadesRequeridas: persona.habilidades, limiteColaboraciones: 1,
        });
        proyecto.agregarPerfil(perfil);
        documentos = new Map();
        model = {
            updateOne: jest.fn(async ({ _id }, { $set }) => {
                const document = new NotificacionModel({ _id, ...$set });
                await document.validate();
                documentos.set(_id, copiar(document.toObject()));
            }),
            find: jest.fn(filtro => ({ sort: orden => ({ lean: async () => {
                expect(orden).toEqual({ fecha: -1 });
                return copiar([...documentos.values()].filter(doc => Object.entries(filtro).every(([key, value]) => doc[key] === value)).sort((a, b) => b.fecha - a.fecha));
            } }) })),
        };
        const colectivos = new Map([colectivo, otroColectivo].map(item => [item.id, item]));
        const colectivoService = new ColectivoService({ findById: async id => colectivos.get(id) ?? null });
        personas = new Map([[persona.id, persona]]);
        const colaboradorService = new ColaboradorService({ findById: async id => personas.get(id) ?? null });
        const proyectoService = new ProyectoService({ findById: async id => id === proyecto.id ? proyecto : null });
        externo = { enviar: jest.fn(async () => true) };
        adaptadores = new Map([['EMAIL', externo]]);
        const replicacion = new ReplicacionNotificacionService(adaptadores);
        const service = new NotificacionService(new NotificacionRepository(model), colectivoService, colaboradorService, proyectoService, replicacion);
        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        // Misma protección que monta routes/index.js.
        app.use('/api/colectivos/:colectivoId/notificaciones', soloColectivoPropio(autenticarDePrueba), crearNotificacionRoutes(service));
        app.use('/api/colaboradores/:id/notificaciones', soloColaboradoraPropia(autenticarDePrueba, 'id'), crearNotificacionesRecibidasRoutes(service));
        app.use(errorHandler);
        server = createServer(app);
        await new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
    });
    afterEach(async () => {
        if (server?.listening) await new Promise(resolve => server.close(resolve));
        jest.restoreAllMocks();
    });

    test.each([null, 'futuro'])('crea el mismo mensaje en enviadas y recibidas sin postulación ni contactos (vencimiento: %s)', async vencimiento => {
        if (vencimiento) proyecto.busquedaAbiertaHasta = new Date(Date.now() + 86400000);
        const creada = await consultar('POST', ruta(), body());
        expect(creada.status).toBe(201);
        expect(notificacionResponseSchema.safeParse(creada.body).success).toBe(true);
        expect(creada.body).toMatchObject({ contenido: 'Te invitamos a colaborar.', colectivoId: colectivo.id, personaId: persona.id, proyectoId: proyecto.id, perfilId: perfil.id });
        expect((await consultar('GET', ruta())).body).toEqual([creada.body]);
        expect((await consultar('GET', `/api/colaboradores/${persona.id}/notificaciones`)).body).toEqual([creada.body]);
        expect((await consultar('GET', ruta(otroColectivo.id))).body).toEqual([]);
        expect(documentos.size).toBe(1);
        expect(perfil.postulaciones).toEqual([]);
        expect(externo.enviar).not.toHaveBeenCalled();
    });

    test.each([
        ['deshabilitada', () => { proyecto.busquedaAbierta = false; }],
        ['perfil cerrado', () => { perfil.busquedaAbierta = false; }],
        ['vencida', () => { proyecto.busquedaAbiertaHasta = new Date('2020-01-01'); }],
        ['cerrado', () => { proyecto.cerrar(); }],
        ['vence ahora', () => { proyecto.busquedaAbiertaHasta = new Date(); }],
    ])('rechaza búsqueda %s antes de guardar o replicar', async (_name, configurar) => {
        configurar();
        persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: 'EMAIL', valor: 'prueba@example.org' }));
        const resultado = await consultar('POST', ruta(), body());
        expect(resultado.status).toBe(409);
        expect(resultado.body.message).toMatch(/búsqueda/);
        expect(model.updateOne).not.toHaveBeenCalled();
        expect(externo.enviar).not.toHaveBeenCalled();
    });

    test('invita a una persona con coincidencia parcial y replica su mensaje sin crear una postulación', async () => {
        perfil.habilidadesRequeridas.push({ codigo: 'javascript' });
        persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: 'EMAIL', valor: 'prueba@example.org' }));
        const creada = await consultar('POST', ruta(), body());
        expect(creada.status).toBe(201);
        expect(documentos.size).toBe(1);
        expect(externo.enviar).toHaveBeenCalledTimes(1);
        expect((await consultar('GET', `/api/colaboradores/${persona.id}/notificaciones`)).body).toEqual([creada.body]);
        expect(perfil.postulaciones).toEqual([]);
    });

    test('una coincidencia parcial no habilita enviar a quien no acepta mensajes', async () => {
        perfil.habilidadesRequeridas.push({ codigo: 'javascript' });
        persona.aceptaMensajeriaInterna = false;
        const resultado = await consultar('POST', ruta(), body());
        expect(resultado.status).toBe(409);
        expect(resultado.body.message).toMatch(/no acepta mensajería/);
        expect(model.updateOne).not.toHaveBeenCalled();
        expect(externo.enviar).not.toHaveBeenCalled();
    });

    test('tener únicamente habilidades opcionales no permite recibir la invitación', async () => {
        perfil.habilidadesOpcionales = [...persona.habilidades];
        persona.habilidades = [];
        persona.habilidades.push({ codigo: 'css' });
        perfil.habilidadesOpcionales.push({ codigo: 'css' });
        const resultado = await consultar('POST', ruta(), body());
        expect(resultado.status).toBe(409);
        expect(resultado.body.message).toMatch(/al menos una habilidad requerida/);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test.each(['incompatible', 'mensajería revocada', 'proyecto ajeno'])('rechaza %s sin guardar', async caso => {
        if (caso === 'incompatible') persona.habilidades = [];
        if (caso === 'mensajería revocada') persona.aceptaMensajeriaInterna = false;
        const resultado = await consultar('POST', caso === 'proyecto ajeno' ? ruta(otroColectivo.id) : ruta(), body());
        expect(resultado.status).toBe(409);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('dos peticiones individuales crean dos internos, replican solo los medios registrados y rechazan a Tero', async () => {
        const react = persona.habilidades[0];
        const js = new Habilidad({ codigo: 'javascript', titulo: 'JavaScript', descripcion: 'Lenguaje' });
        const css = new Habilidad({ codigo: 'css', titulo: 'CSS', descripcion: 'Estilos' });
        perfil.habilidadesRequeridas = [react, js];
        perfil.habilidadesOpcionales = [css];
        persona.nombreFantasia = 'Yacaré';
        persona.habilidades = [react, js, css];
        persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: 'EMAIL', valor: 'yacare@example.org' }));
        persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: 'WHATSAPP', valor: '+5491112345678' }));
        const whatsapp = { enviar: jest.fn(async () => true) };
        adaptadores.set('WHATSAPP', whatsapp);
        const calden = new PersonaColaboradora({ nombreFantasia: 'Calden', habilidades: [react, js], aceptaMensajeriaInterna: true });
        const tero = new PersonaColaboradora({ nombreFantasia: 'Tero', habilidades: [react], aceptaMensajeriaInterna: false });
        personas.set(calden.id, calden);
        personas.set(tero.id, tero);
        const primera = await consultar('POST', ruta(), body());
        const segunda = await consultar('POST', ruta(), { ...body(), personaId: calden.id });
        expect([primera.status, segunda.status]).toEqual([201, 201]);
        expect(documentos.size).toBe(2);
        expect(externo.enviar).toHaveBeenCalledTimes(1);
        expect(whatsapp.enviar).toHaveBeenCalledTimes(1);
        expect(externo.enviar.mock.calls[0][0].destino).toBe('yacare@example.org');
        expect(whatsapp.enviar.mock.calls[0][0].destino).toBe('+5491112345678');
        expect(documentos.get(primera.body.id).mediosExternosUtilizados.map(m => m.tipo)).toEqual(['EMAIL', 'WHATSAPP']);
        expect(documentos.get(segunda.body.id).mediosExternosUtilizados).toEqual([]);
        expect((await consultar('GET', `/api/colaboradores/${persona.id}/notificaciones`)).body).toEqual([primera.body]);
        expect((await consultar('GET', `/api/colaboradores/${calden.id}/notificaciones`)).body).toEqual([segunda.body]);
        const rechazo = await consultar('POST', ruta(), { ...body(), personaId: tero.id });
        expect(rechazo.status).toBe(409);
        expect(rechazo.body.message).toMatch(/no acepta mensajería/);
        expect(documentos.size).toBe(2);
        expect((await consultar('GET', `/api/colaboradores/${tero.id}/notificaciones`)).body).toEqual([]);
        expect(externo.enviar).toHaveBeenCalledTimes(1);
        expect(whatsapp.enviar).toHaveBeenCalledTimes(1);
    });

    test.each(['colectivo', 'persona', 'proyecto', 'perfil'])('responde 404 para %s inexistente', async caso => {
        const datos = body();
        if (caso !== 'colectivo') datos[`${caso}Id`] = randomUUID();
        expect((await consultar('POST', caso === 'colectivo' ? ruta(randomUUID()) : ruta(), datos)).status).toBe(404);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test.each([
        { contenido: '' }, { contenido: '   ' }, { contenido: 5 },
        { personaId: 'invalido' }, { proyectoId: 'invalido' }, { perfilId: 'invalido' },
        { id: randomUUID() }, { fecha: '2026-01-01' },
    ])('valida body estricto %p', async cambio => {
        expect((await consultar('POST', ruta(), { ...body(), ...cambio })).status).toBe(400);
        expect(model.updateOne).not.toHaveBeenCalled();
    });

    test('valida el colectivo y distingue bandeja vacía de actor inexistente', async () => {
        expect((await consultar('POST', ruta('invalido'), body())).status).toBe(400);
        expect((await consultar('GET', ruta())).body).toEqual([]);
        expect((await consultar('GET', ruta('invalido'))).status).toBe(400);
        expect((await consultar('GET', ruta(randomUUID()))).status).toBe(404);
    });

    test('conserva mensajes tras cierre, revocación y eliminación del perfil, ordenados por fecha', async () => {
        const primera = await consultar('POST', ruta(), body());
        documentos.get(primera.body.id).fecha = new Date('2020-01-01');
        const segunda = await consultar('POST', ruta(), { ...body(), contenido: 'Otra invitación' });
        proyecto.cerrar();
        persona.aceptaMensajeriaInterna = false;
        proyecto.perfiles = [];
        const listado = await consultar('GET', ruta());
        expect(listado.status).toBe(200);
        expect(listado.body.map(item => item.id)).toEqual([segunda.body.id, primera.body.id]);
        expect(listado.body.every(item => notificacionResponseSchema.safeParse(item).success)).toBe(true);
    });

    test('fallo externo conserva el mensaje y el DTO no expone contactos ni estados de entrega', async () => {
        persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: 'EMAIL', valor: 'prueba@example.org' }));
        externo.enviar.mockRejectedValue(new Error('Proveedor no disponible'));
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        const creada = await consultar('POST', ruta(), body());
        expect(creada.status).toBe(201);
        expect((await consultar('GET', ruta())).body).toEqual([creada.body]);
        expect(JSON.stringify(creada.body)).not.toMatch(/prueba@example.org|mediosExternos|entregado|leido/);
        expect(documentos.size).toBe(1);
    });

    test('el fallo del primer guardado no llama a proveedores', async () => {
        persona.agregarMedioDeContacto(new MedioDeContacto({ tipo: 'EMAIL', valor: 'prueba@example.org' }));
        model.updateOne.mockRejectedValueOnce(new Error('Almacenamiento no disponible'));
        jest.spyOn(console, 'error').mockImplementation(() => {});
        expect((await consultar('POST', ruta(), body())).status).toBe(500);
        expect(externo.enviar).not.toHaveBeenCalled();
        expect(documentos.size).toBe(0);
    });

    test('OpenAPI conserva DTO y documenta búsqueda abierta', () => {
        const operation = generarSwagger().paths['/api/colectivos/{colectivoId}/notificaciones'].post;
        expect(operation.description).toMatch(/busquedaAbierta true/);
        expect(operation.responses['201']).toBeDefined();
        expect(operation.responses['409'].description).toMatch(/vencida/);
    });
});

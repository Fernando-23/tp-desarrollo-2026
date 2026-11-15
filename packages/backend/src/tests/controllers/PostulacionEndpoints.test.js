import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { createServer, request } from 'node:http';
import { randomUUID } from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import { autenticarDePrueba, cookieDelDuenioDeRuta, cookieDeColectivo, cookieDeColaboradora } from '../helpers/auth.js';
import { crearRoutes } from '../../routes/index.js';
import { errorHandler } from '../../middlewares/ErrorHandler.js';
import { PostulacionService } from '../../services/PostulacionService.js';
import { ColaboradorService } from '../../services/ColaboradorService.js';
import { ProyectoService } from '../../services/ProyectoService.js';
import { PerfilService } from '../../services/PerfilService.js';
import { PerfilRepository } from '../../repositories/PerfilRepository.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Perfil } from '../../domain/Perfil.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { ColectivoNotFoundError } from '../../domain/errors/ColectivoErrors.js';
import { postulacionResponseSchema, postulacionColectivoResponseSchema, postulacionAceptadaPublicaResponseSchema } from '../../schemas/PostulacionSchema.js';
import { generarSwagger } from '../../config/swagger.js';
import '../../docs/PostulacionDocs.js';

describe('Endpoints de postulaciones', () => {
    let server, colectivo, otroColectivo, perfil, primera, segunda, ajena, repository;
    let colectivoService;
    let personaNueva, colaboradorService;

    // Por defecto actúa como dueño del recurso de la URL; cookie null = sin sesión.
    const consultar = (method, path, body, cookie = cookieDelDuenioDeRuta(path)) => new Promise((resolve, reject) => {
        const contenidoBody = body === undefined ? undefined : JSON.stringify(body);
        const req = request({
            hostname: '127.0.0.1', port: server.address().port, method, path,
            headers: { ...(cookie ? { Cookie: cookie } : {}),
                ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(contenidoBody) }) },
        }, res => {
            let contenido = '';
            res.setEncoding('utf8');
            res.on('data', parte => { contenido += parte; });
            res.on('error', reject);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: res.headers['content-type']?.includes('application/json') ? JSON.parse(contenido) : contenido }); }
                catch (error) { reject(error); }
            });
        });
        req.on('error', reject);
        req.end(contenidoBody);
    });
    const ruta = (colectivoId = colectivo.id) => `/api/colectivos/${colectivoId}/postulaciones`;
    const rutaPersona = (personaId = personaNueva.id) => `/api/colaboradores/${personaId}/postulaciones`;
    const datosPostulacion = () => ({ proyectoId: perfil.proyecto.id, perfilId: perfil.id });
    const rutaParticipante = (colectivoId = colectivo.id, proyectoId = perfil.proyecto.id, personaId = primera.personaColaboradora.id) =>
        `/api/colectivos/${colectivoId}/proyectos/${proyectoId}/participantes/${personaId}`;
    const rutaParticipacionPropia = (personaId = primera.personaColaboradora.id, proyectoId = perfil.proyecto.id) =>
        `/api/colaboradores/${personaId}/proyectos/${proyectoId}/participacion`;

    beforeEach(async () => {
        colectivo = new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        otroColectivo = new Colectivo({ nombre: 'Otro colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) });
        const colectivos = new Map([[colectivo.id, colectivo], [otroColectivo.id, otroColectivo]]);
        colectivoService = { obtenerColectivoPorId: jest.fn(async id => {
            if (!colectivos.has(id)) throw new ColectivoNotFoundError(id);
            return colectivos.get(id);
        }) };
        const crearProyecto = propietario => {
            const proyecto = new Proyecto({
                titulo: 'Proyecto', descripcion: 'Proyecto de prueba', colectivo: propietario,
                fechaLimite: new Date(Date.now() + 86400000),
                enlaceSistemaEnFuncionamiento: 'https://example.com', enlaceCodigoFuente: 'https://github.com/example/repo',
            });
            proyecto.agregarPerfil(new Perfil({
                nombre: 'Frontend', descripcion: 'Desarrollo de interfaces', proyecto, limiteColaboraciones: 1,
                unidadCompromiso: 'HORAS_MENSUALES', cantidadHoras: 10, modalidadesColaboracion: ['GRATUITA'],
                habilidadesRequeridas: [{ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' }],
            }));
            return proyecto;
        };
        const proyecto = crearProyecto(colectivo);
        const otroProyecto = crearProyecto(otroColectivo);
        perfil = proyecto.perfiles[0];
        const crearPersona = nombre => new PersonaColaboradora({
            nombreFantasia: nombre, nombre: 'Nombre privado', apellido: 'Apellido privado',
            habilidades: perfil.habilidadesRequeridas,
            mediosDeContacto: [{ tipo: 'EMAIL', valor: 'privado@example.com' }],
        });
        primera = perfil.postular(crearPersona('Ana'));
        segunda = perfil.postular(crearPersona('Beto'), { esAnonima: true });
        ajena = otroProyecto.perfiles[0].postular(crearPersona('Carla'));
        personaNueva = crearPersona('Dani');
        const personas = new Map([primera.personaColaboradora, segunda.personaColaboradora, ajena.personaColaboradora, personaNueva].map(p => [p.id, p]));
        colaboradorService = new ColaboradorService({ findById: async id => personas.get(id) ?? null });
        jest.spyOn(colaboradorService, 'obtenerColaboradorPorId');
        const postulaciones = new Map([primera, segunda, ajena].map(p => [p.id, p]));
        // Los repositorios se simulan; las reglas de dominio y el servicio son reales.
        repository = {
            findById: jest.fn(async id => postulaciones.get(id) ?? null),
            findByProyectoIds: jest.fn(async ids => [...postulaciones.values()].filter(p => ids.includes(p.perfil.proyecto.id))),
            findByPersonaId: jest.fn(async id => [...postulaciones.values()].filter(p => p.personaColaboradora.id === id)),
            findAceptadasPorPersonaYProyecto: jest.fn(async (personaId, proyectoId) => [...postulaciones.values()].filter(p => p.personaColaboradora.id === personaId && p.perfil.proyecto.id === proyectoId && p.estado === 'ACEPTADA')),
            guardarBajas: jest.fn(async bajas => bajas),
            cargarEnProyectos: jest.fn(async proyectos => {
                for (const proyecto of proyectos) {
                    for (const perfil of proyecto.perfiles) {
                        perfil.postulaciones = [...postulaciones.values()].filter(p => p.perfil.id === perfil.id && p.perfil.proyecto.id === proyecto.id);
                    }
                }
            }),
            save: jest.fn(async p => {
                postulaciones.set(p.id, p);
                return p;
            }),
        };
        const proyectoRepository = {
            findAll: async () => [proyecto, otroProyecto],
            findByColectivoId: async id => [proyecto, otroProyecto].filter(p => p.colectivo.id === id),
            findById: async id => [proyecto, otroProyecto].find(p => p.id === id) ?? null,
            findAbiertosParaHabilidades: async codigos => [proyecto, otroProyecto].filter(p => !p.estaCerrado() && p.perfiles.some(perfil => perfil.habilidadesRequeridas.some(h => codigos.includes(h.codigo)))),
            save: async p => p,
        };
        const postulacionService = new PostulacionService(repository, proyectoRepository, colectivoService, colaboradorService);
        const proyectoService = new ProyectoService(proyectoRepository, colectivoService, null, colaboradorService, repository);
        const perfilService = new PerfilService(new PerfilRepository(proyectoRepository), proyectoService);
        const app = express();
        app.use(express.json());
        app.use(cookieParser());
        app.use('/api', crearRoutes({ postulacionService, proyectoService, perfilService }, autenticarDePrueba));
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

    test.each([false, true])('PATCH baja solo una postulación y conserva otra aceptación y sus contactos (anónima: %s)', async esAnonima => {
        const otroPerfil = new Perfil({ ...perfil, id: undefined });
        perfil.proyecto.agregarPerfil(otroPerfil);
        primera.esAnonima = esAnonima;
        const otra = await consultar('POST', rutaPersona(primera.personaColaboradora.id), { ...datosPostulacion(), perfilId: otroPerfil.id, esAnonima: true });
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        await consultar('PATCH', `${ruta()}/${otra.body.id}/aceptacion`);
        const fechaRevision = primera.fechaRevision.toISOString();
        perfil.proyecto.cerrar();

        const baja = await consultar('PATCH', `${ruta()}/${primera.id}/baja`, { origenBaja: 'PERSONA_COLABORADORA' });

        expect(baja.status).toBe(200);
        expect(baja.body).toMatchObject({ id: primera.id, estado: 'BAJA', origenBaja: 'COLECTIVO', personaId: null, personaColaboradora: null, fechaRevision });
        expect(postulacionColectivoResponseSchema.safeParse(baja.body).success).toBe(true);
        expect(repository.guardarBajas).toHaveBeenCalledWith([primera]);
        const historial = (await consultar('GET', ruta())).body;
        expect(historial.find(p => p.id === otra.body.id)).toMatchObject({ estado: 'ACEPTADA', personaId: primera.personaColaboradora.id });
        expect(historial.find(p => p.id === otra.body.id).personaColaboradora.mediosDeContacto[0].valor).toBe('privado@example.com');
        const perfiles = (await consultar('GET', `/api/proyectos/${perfil.proyecto.id}`)).body.perfiles;
        expect(perfiles.find(p => p.id === perfil.id).postulacionesAceptadas).toHaveLength(0);
        expect(perfiles.find(p => p.id === otroPerfil.id).postulacionesAceptadas).toHaveLength(1);
        expect(segunda.estado).toBe('PENDIENTE');
        expect((await consultar('PATCH', `${ruta()}/${primera.id}/baja`)).status).toBe(409);
        expect(primera.fechaBaja.toISOString()).toBe(baja.body.fechaBaja);
        expect(repository.guardarBajas).toHaveBeenCalledTimes(1);
    });

    test.each(['PENDIENTE', 'RECHAZADA'])('la baja individual rechaza estado %s sin guardar', async estado => {
        if (estado === 'RECHAZADA') await consultar('PATCH', `${ruta()}/${primera.id}/rechazo`);
        expect((await consultar('PATCH', `${ruta()}/${primera.id}/baja`)).status).toBe(409);
        expect(primera.estado).toBe(estado);
        expect(repository.guardarBajas).not.toHaveBeenCalled();
    });

    test.each([
        ['invalido', null, 400], [null, 'invalido', 400],
        ['ausente', null, 404], [null, 'ausente', 404], ['ajeno', null, 409],
    ])('la baja individual valida colectivo=%s y postulación=%s', async (org, id, status) => {
        const colectivoId = org === 'ausente' ? randomUUID() : org === 'ajeno' ? otroColectivo.id : org || colectivo.id;
        const postulacionId = id === 'ausente' ? randomUUID() : id || primera.id;
        expect((await consultar('PATCH', `${ruta(colectivoId)}/${postulacionId}/baja`)).status).toBe(status);
        expect(repository.guardarBajas).not.toHaveBeenCalled();
        expect(primera.estado).toBe('PENDIENTE');
    });

    test.each([['colectivo', 'COLECTIVO'], ['persona', 'PERSONA_COLABORADORA']])('DELETE de %s desasocia todos los perfiles, conserva historial y libera cupos', async (actor, origen) => {
        const otroPerfil = new Perfil({ ...perfil, id: undefined });
        perfil.proyecto.agregarPerfil(otroPerfil);
        const segundaParticipacion = await consultar('POST', rutaPersona(primera.personaColaboradora.id), { ...datosPostulacion(), perfilId: otroPerfil.id, esAnonima: true });
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        await consultar('PATCH', `${ruta()}/${segundaParticipacion.body.id}/aceptacion`);
        const fechas = primera.fechaRevision.toISOString();

        const path = actor === 'colectivo' ? rutaParticipante() : rutaParticipacionPropia();
        const baja = await consultar('DELETE', path);

        expect(baja.status).toBe(200);
        expect(baja.body.map(p => p.id)).toEqual([primera.id, segundaParticipacion.body.id]);
        for (const dto of baja.body) {
            const schema = actor === 'colectivo' ? postulacionColectivoResponseSchema : postulacionResponseSchema;
            expect(schema.safeParse(dto).success).toBe(true);
            expect(dto).toMatchObject({ estado: 'BAJA', origenBaja: origen, fechaBaja: expect.any(String) });
            if (actor === 'colectivo') expect(dto).toMatchObject({ personaId: null, personaColaboradora: null });
        }
        expect(baja.body[0].fechaRevision).toBe(fechas);
        expect(baja.body[0].fechaBaja).toBe(baja.body[1].fechaBaja);
        expect(baja.body[1].personaId).toBeNull();
        const lectura = await consultar('GET', `/api/proyectos/${perfil.proyecto.id}`);
        expect(lectura.body.perfiles.every(p => p.postulacionesAceptadas.length === 0)).toBe(true);
        const bandejaPropia = await consultar('GET', rutaPersona(primera.personaColaboradora.id));
        expect(bandejaPropia.body.map(p => p.id)).toEqual([primera.id, segundaParticipacion.body.id]);
        expect(bandejaPropia.body.every(p => p.estado === 'BAJA')).toBe(true);
        expect((await consultar('GET', `${rutaPersona(primera.personaColaboradora.id)}?estado=ACEPTADA`)).body).toEqual([]);
        const historial = await consultar('GET', ruta());
        expect(historial.body.filter(p => p.estado === 'BAJA')).toHaveLength(2);
        for (const dto of historial.body.filter(p => p.estado === 'BAJA')) {
            expect(dto).toMatchObject({ personaId: null, personaColaboradora: null });
        }
        expect(historial.body.find(p => p.id === segunda.id).estado).toBe('PENDIENTE');
        expect((await consultar('PATCH', `${ruta()}/${segunda.id}/aceptacion`)).status).toBe(200);
        const repetida = await consultar('DELETE', path);
        expect(repetida.status).toBe(409);
        expect(primera.fechaBaja.toISOString()).toBe(baja.body[0].fechaBaja);
        expect(repository.guardarBajas).toHaveBeenCalledTimes(1);
        expect((await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`)).status).toBe(409);
        expect(JSON.stringify(baja.body)).not.toMatch(/privado|mediosDeContacto/);
    });

    test.each([['colectivo', 'COLECTIVO', 'PERSONA_COLABORADORA'], ['persona', 'PERSONA_COLABORADORA', 'COLECTIVO']])('%s asigna el origen del servidor y admite baja con proyecto cerrado', async (actor, origen, origenDelBody) => {
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        perfil.proyecto.cerrar();

        const baja = await consultar('DELETE', actor === 'colectivo' ? rutaParticipante() : rutaParticipacionPropia(), { origenBaja: origenDelBody });

        expect(baja.status).toBe(200);
        expect(baja.body[0].origenBaja).toBe(origen);
        expect(ajena.estado).toBe('PENDIENTE');
    });

    test.each(['colectivo', 'proyecto', 'persona'])('la baja responde 404 si no existe %s', async recurso => {
        const path = rutaParticipante(
            recurso === 'colectivo' ? randomUUID() : colectivo.id,
            recurso === 'proyecto' ? randomUUID() : perfil.proyecto.id,
            recurso === 'persona' ? randomUUID() : primera.personaColaboradora.id,
        );

        expect((await consultar('DELETE', path)).status).toBe(404);
        expect(repository.guardarBajas).not.toHaveBeenCalled();
    });

    test.each(['colectivo', 'proyecto', 'persona'])('la baja valida UUID de %s sin llamar al servicio', async recurso => {
        const path = rutaParticipante(
            recurso === 'colectivo' ? 'invalido' : colectivo.id,
            recurso === 'proyecto' ? 'invalido' : perfil.proyecto.id,
            recurso === 'persona' ? 'invalido' : primera.personaColaboradora.id,
        );

        expect((await consultar('DELETE', path)).status).toBe(400);
        expect(colectivoService.obtenerColectivoPorId).not.toHaveBeenCalled();
        expect(repository.guardarBajas).not.toHaveBeenCalled();
    });

    test('la baja rechaza otro colectivo y personas sin participaciones aceptadas', async () => {
        expect((await consultar('DELETE', rutaParticipante(otroColectivo.id))).status).toBe(409);
        expect((await consultar('DELETE', rutaParticipante())).status).toBe(409);
        expect(primera.estado).toBe('PENDIENTE');
        expect(repository.guardarBajas).not.toHaveBeenCalled();
    });

    test.each(['persona', 'proyecto'])('la baja propia responde 404 si no existe %s', async recurso => {
        const path = rutaParticipacionPropia(
            recurso === 'persona' ? randomUUID() : primera.personaColaboradora.id,
            recurso === 'proyecto' ? randomUUID() : perfil.proyecto.id,
        );

        expect((await consultar('DELETE', path)).status).toBe(404);
        expect(repository.guardarBajas).not.toHaveBeenCalled();
    });

    test.each(['persona', 'proyecto'])('la baja propia valida UUID de %s antes de llamar al servicio', async recurso => {
        const path = rutaParticipacionPropia(
            recurso === 'persona' ? 'invalido' : primera.personaColaboradora.id,
            recurso === 'proyecto' ? 'invalido' : perfil.proyecto.id,
        );

        expect((await consultar('DELETE', path)).status).toBe(400);
        expect(colaboradorService.obtenerColaboradorPorId).not.toHaveBeenCalled();
        expect(repository.guardarBajas).not.toHaveBeenCalled();
    });

    test('la baja propia sin aceptadas no retira solicitudes pendientes ni participaciones de otra persona', async () => {
        expect((await consultar('DELETE', rutaParticipacionPropia())).status).toBe(409);
        expect(primera.estado).toBe('PENDIENTE');
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);

        const resultado = await consultar('DELETE', rutaParticipacionPropia(personaNueva.id));

        expect(resultado.status).toBe(409);
        expect(primera.estado).toBe('ACEPTADA');
        expect(repository.guardarBajas).not.toHaveBeenCalled();
    });

    test.each([
        ['GET', '/api/colaboraciones'], ['GET', '/api/colaboraciones/inexistente'],
        ['POST', '/api/colaboradores/persona/colaboraciones'], ['GET', '/api/colaboradores/persona/colaboraciones'],
    ])('la ruta anterior %s %s ya no existe', async (method, path) => {
        expect((await consultar(method, path)).status).toBe(404);
    });

    test('el GET privado de la persona conserva la pendiente y su posterior aceptación', async () => {
        const creada = await consultar('POST', rutaPersona(), datosPostulacion());
        expect((await consultar('GET', rutaPersona())).body).toEqual([creada.body]);
        await consultar('PATCH', `${ruta()}/${creada.body.id}/aceptacion`);

        const resultado = await consultar('GET', rutaPersona());
        expect(resultado.status).toBe(200);
        expect(resultado.body.map(p => p.id)).toEqual([creada.body.id]);
        expect(resultado.body[0].estado).toBe('ACEPTADA');
    });

    test('repetir la postulación al mismo perfil responde 409 mientras la anterior siga pendiente o aceptada', async () => {
        const creada = await consultar('POST', rutaPersona(), datosPostulacion());
        expect((await consultar('POST', rutaPersona(), datosPostulacion())).status).toBe(409);
        await consultar('PATCH', `${ruta()}/${creada.body.id}/aceptacion`);
        expect((await consultar('POST', rutaPersona(), { ...datosPostulacion(), esAnonima: true })).status).toBe(409);

        expect((await consultar('GET', rutaPersona())).body.map(p => p.id)).toEqual([creada.body.id]);
    });

    test('la bandeja privada incluye todos los estados y anónimas propias sin datos personales ni contactos', async () => {
        // En un mismo perfil solo se vuelve a postular después de un rechazo o una baja.
        const rechazada = await consultar('POST', rutaPersona(), datosPostulacion());
        await consultar('PATCH', `${ruta()}/${rechazada.body.id}/rechazo`);
        const baja = await consultar('POST', rutaPersona(), datosPostulacion());
        await consultar('PATCH', `${ruta()}/${baja.body.id}/aceptacion`);
        await consultar('PATCH', `${ruta()}/${baja.body.id}/baja`);
        const anonima = await consultar('POST', rutaPersona(), { ...datosPostulacion(), esAnonima: true });
        await consultar('PATCH', `${ruta()}/${anonima.body.id}/aceptacion`);
        const pendiente = await consultar('POST', rutaPersona(), { proyectoId: ajena.perfil.proyecto.id, perfilId: ajena.perfil.id });

        const listado = await consultar('GET', rutaPersona());
        expect(listado.status).toBe(200);
        expect(listado.body.map(p => p.id)).toEqual([rechazada.body.id, baja.body.id, anonima.body.id, pendiente.body.id]);
        expect(listado.body.map(p => p.estado)).toEqual(['RECHAZADA', 'BAJA', 'ACEPTADA', 'PENDIENTE']);
        expect(listado.body.find(p => p.id === anonima.body.id)).toMatchObject({ personaId: null, esAnonima: true });
        expect(listado.body.every(p => postulacionResponseSchema.safeParse(p).success)).toBe(true);
        expect(JSON.stringify(listado.body)).not.toMatch(/privado|mediosDeContacto|personaColaboradora/);
        for (const estado of ['PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'BAJA']) {
            const filtrado = await consultar('GET', `${rutaPersona()}?estado=${estado}`);
            expect(filtrado.status).toBe(200);
            expect(filtrado.body).toEqual(listado.body.filter(p => p.estado === estado));
        }
        expect((await consultar('GET', `${rutaPersona()}?estado=`)).body).toEqual(listado.body);
    });

    test.each(['estado=INVENTADO', 'estado=aceptada', 'personaId=otra-persona'])('rechaza el filtro privado inválido %s antes de consultar postulaciones', async query => {
        expect((await consultar('GET', `${rutaPersona()}?${query}`)).status).toBe(400);
        expect(repository.findByPersonaId).not.toHaveBeenCalled();
    });

    test('OpenAPI documenta la bandeja privada, sus estados y la cookie de auth', () => {
        const operacion = generarSwagger().paths['/api/colaboradores/{personaId}/postulaciones'].get;
        expect(operacion.summary).toMatch(/privada/);
        expect(operacion.security).toEqual([{ cookieAuth: [] }]);
        expect(operacion.parameters.find(p => p.name === 'estado').schema.enum).toEqual(['PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'BAJA']);
        expect(operacion.responses['200'].content['application/json'].schema.items).toEqual({ $ref: '#/components/schemas/Postulacion' });
        expect(operacion.responses['401']).toBeDefined();
        expect(operacion.responses['403']).toBeDefined();
    });

    test.each([['invalido', 400], ['ausente', 404]])('el GET de la persona informa identificador %s', async (caso, status) => {
        expect((await consultar('GET', rutaPersona(caso === 'ausente' ? randomUUID() : caso))).status).toBe(status);
    });

    test('los GET públicos de proyecto y perfil muestran solo aceptadas desde postulaciones', async () => {
        await consultar('PATCH', `${ruta()}/${segunda.id}/rechazo`);
        const nueva = await consultar('POST', rutaPersona(), { ...datosPostulacion(), esAnonima: true });
        await consultar('PATCH', `${ruta()}/${nueva.body.id}/aceptacion`);
        perfil.postulaciones = []; // La siguiente lectura debe reconstruir desde el repositorio.

        const proyecto = await consultar('GET', `/api/proyectos/${perfil.proyecto.id}`);
        expect(proyecto.status).toBe(200);
        expect(proyecto.body).not.toHaveProperty('colaboraciones');
        expect(proyecto.body.perfiles[0].postulacionesAceptadas).toEqual([
            expect.objectContaining({ id: nueva.body.id, personaId: null, estado: 'ACEPTADA' }),
        ]);
        const listado = await consultar('GET', '/api/proyectos');
        expect(listado.body.find(p => p.id === perfil.proyecto.id).perfiles[0].postulacionesAceptadas).toEqual(proyecto.body.perfiles[0].postulacionesAceptadas);
        const individual = await consultar('GET', `/api/proyectos/${perfil.proyecto.id}/perfiles/${perfil.id}`);
        expect(individual.body.postulacionesAceptadas).toEqual(proyecto.body.perfiles[0].postulacionesAceptadas);
        const perfiles = await consultar('GET', `/api/proyectos/${perfil.proyecto.id}/perfiles`);
        expect(perfiles.body[0].postulacionesAceptadas).toEqual(individual.body.postulacionesAceptadas);
        expect(JSON.stringify(proyecto.body)).not.toMatch(/privado|mediosDeContacto|personaColaboradora/);
    });

    test('una búsqueda compatible y el cierre del proyecto conservan sus participaciones aceptadas', async () => {
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        const buscados = await consultar('GET', `/api/proyectos/compatibles?colaboradorId=${personaNueva.id}`);
        expect(buscados.body.find(p => p.id === perfil.proyecto.id).perfiles[0].postulacionesAceptadas[0].id).toBe(primera.id);

        const cerrado = await consultar('PATCH', `/api/proyectos/${perfil.proyecto.id}/cierre`, undefined, cookieDeColectivo(colectivo.id));
        expect(cerrado.status).toBe(200);
        expect(cerrado.body.estado).toBe('CERRADO');
        expect(cerrado.body.perfiles[0].postulacionesAceptadas[0].id).toBe(primera.id);
    });

    test.each([['aceptacion', 'ACEPTADA'], ['rechazo', 'RECHAZADA']])('crea una pendiente con coincidencia y permite su posterior %s por el colectivo', async (accion, estado) => {
        expect(personaNueva.habilidades).toHaveLength(1);
        const { status, body } = await consultar('POST', rutaPersona(), datosPostulacion());

        expect(status).toBe(201);
        expect(body).toMatchObject({
            personaId: personaNueva.id, ...datosPostulacion(), estado: 'PENDIENTE', fechaRevision: null, esAnonima: false,
        });
        expect(postulacionResponseSchema.safeParse(body).success).toBe(true);
        expect(JSON.stringify(body)).not.toMatch(/privado|mediosDeContacto|personaColaboradora/);
        expect(repository.save).toHaveBeenCalledTimes(1);
        const listado = await consultar('GET', ruta());
        expect(listado.body.find(p => p.id === body.id)).toMatchObject({ estado: 'PENDIENTE' });

        const revisada = await consultar('PATCH', `${ruta()}/${body.id}/${accion}`);
        expect(revisada.status).toBe(200);
        expect(revisada.body).toMatchObject({ id: body.id, estado, fechaRevision: expect.any(String) });
    });

    test('permite postularse con coincidencia parcial y aparece en la bandeja personal', async () => {
        perfil.agregarHabilidadRequerida(new Habilidad({ codigo: 'node.js', titulo: 'Node.js', descripcion: 'Backend' }));
        expect(perfil.cumpleRequisitos(personaNueva)).toBe(false);
        const creada = await consultar('POST', rutaPersona(), datosPostulacion());
        expect(creada.status).toBe(201);
        expect((await consultar('GET', rutaPersona())).body).toContainEqual(creada.body);
    });

    test.each(['sin habilidades', 'solo opcionales'])('responde 409 para %s y no crea la postulación', async caso => {
        const opcional = new Habilidad({ codigo: 'css', titulo: 'CSS', descripcion: 'Estilos' });
        perfil.agregarHabilidadOpcional(opcional);
        personaNueva.habilidades = caso === 'sin habilidades' ? [] : [opcional];
        const resultado = await consultar('POST', rutaPersona(), datosPostulacion());
        expect(resultado.status).toBe(409);
        expect(resultado.body.message).toMatch(/al menos una de las habilidades requeridas/);
        expect(repository.save).not.toHaveBeenCalled();
        expect(personaNueva.postulaciones).toHaveLength(0);
        expect(perfil.postulaciones.map(p => p.id)).toEqual([primera.id, segunda.id]);
        expect((await consultar('GET', rutaPersona())).body).toEqual([]);
    });

    test('permite crear una postulación anónima y oculta personaId en la respuesta', async () => {
        const { status, body } = await consultar('POST', rutaPersona(), { ...datosPostulacion(), esAnonima: true });

        expect(status).toBe(201);
        expect(body).toMatchObject({ esAnonima: true, personaId: null, estado: 'PENDIENTE' });
        expect(repository.save.mock.calls[0][0].personaColaboradora.id).toBe(personaNueva.id);
    });

    test('permite postularse con el cupo completo si la búsqueda sigue abierta', async () => {
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);

        const resultado = await consultar('POST', rutaPersona(), datosPostulacion());
        expect(resultado.status).toBe(201);
        expect(resultado.body.estado).toBe('PENDIENTE');
    });

    test.each([
        ['deshabilitada', p => { p.busquedaAbierta = false; }],
        ['perfil cerrado', () => { perfil.busquedaAbierta = false; }],
        ['vencida', p => { p.busquedaAbiertaHasta = new Date('2020-01-01'); }],
        ['proyecto cerrado', p => { p.cerrar(); }],
    ])('responde 409 y no guarda si la búsqueda está %s', async (_caso, configurar) => {
        configurar(perfil.proyecto);

        expect((await consultar('POST', rutaPersona(), datosPostulacion())).status).toBe(409);
        expect(repository.save).not.toHaveBeenCalled();
        expect(personaNueva.postulaciones).toHaveLength(0);
    });

    test.each(['persona', 'proyecto', 'perfil'])('responde 404 si no existe %s al postularse', async recurso => {
        const body = datosPostulacion();
        if (recurso === 'proyecto') body.proyectoId = randomUUID();
        if (recurso === 'perfil') body.perfilId = randomUUID();
        const path = recurso === 'persona' ? rutaPersona(randomUUID()) : rutaPersona();

        expect((await consultar('POST', path, body)).status).toBe(404);
        expect(repository.save).not.toHaveBeenCalled();
    });

    test('responde 404 si el perfil indicado pertenece a otro proyecto', async () => {
        const resultado = await consultar('POST', rutaPersona(), { ...datosPostulacion(), perfilId: ajena.perfil.id });

        expect(resultado.status).toBe(404);
        expect(repository.save).not.toHaveBeenCalled();
    });

    test('valida el UUID de la persona antes de llamar al servicio', async () => {
        expect((await consultar('POST', rutaPersona('invalido'), datosPostulacion())).status).toBe(400);
        expect(colaboradorService.obtenerColaboradorPorId).not.toHaveBeenCalled();
    });

    test.each([
        ['proyectoId', 'invalido'], ['perfilId', 'invalido'], ['esAnonima', 'true'], ['esAnonima', null],
        ['estado', 'ACEPTADA'], ['personaId', 'otra-persona'], ['fechaPostulacion', '2026-01-01'],
    ])('rechaza el campo inválido o no admitido %s: %p', async (campo, valor) => {
        const resultado = await consultar('POST', rutaPersona(), { ...datosPostulacion(), [campo]: valor });

        expect(resultado.status).toBe(400);
        expect(resultado.body).toMatchObject({ error: 'ValidationError', errores: expect.any(Array) });
        expect(colaboradorService.obtenerColaboradorPorId).not.toHaveBeenCalled();
        expect(repository.save).not.toHaveBeenCalled();
    });

    test.each([undefined, {}])('rechaza un body ausente o incompleto: %p', async body => {
        expect((await consultar('POST', rutaPersona(), body)).status).toBe(400);
        expect(repository.save).not.toHaveBeenCalled();
    });

    test('lista solo las postulaciones del colectivo con alias y presentación sin datos de contacto ni ciclos', async () => {
        const { status, body } = await consultar('GET', ruta());

        expect(status).toBe(200);
        expect(body.map(p => p.id)).toEqual([primera.id, segunda.id]);
        expect(body[0]).toEqual({
            id: primera.id, personaId: null, proyectoId: perfil.proyecto.id, perfilId: perfil.id,
            fechaPostulacion: primera.fechaPostulacion.toISOString(), fechaRevision: null, estado: 'PENDIENTE', esAnonima: false,
            fechaBaja: null, origenBaja: null, personaColaboradora: null,
            resumenEvaluacion: { habilidades: [{ codigo: 'react', titulo: 'React' }], nombreFantasia: 'Ana', presentacion: null },
        });
        expect(body[1].personaId).toBeNull();
        for (const dto of body) expect(postulacionColectivoResponseSchema.safeParse(dto).success).toBe(true);
        expect(JSON.stringify(body)).not.toMatch(/privado|mediosDeContacto/);
    });

    test('admite nombre de fantasía y presentación ausentes en la evaluación de una pendiente', async () => {
        primera.personaColaboradora.nombreFantasia = null;
        const pendiente = (await consultar('GET', ruta())).body.find(p => p.id === primera.id);
        expect(pendiente.resumenEvaluacion).toMatchObject({ nombreFantasia: null, presentacion: null });
        expect(postulacionColectivoResponseSchema.safeParse(pendiente).success).toBe(true);
        for (const dato of [{ nombre: 'Nombre privado' }, { apellido: 'Apellido privado' }, { cuentas: [] }, { mediosDeContacto: [] }]) {
            expect(postulacionColectivoResponseSchema.safeParse({
                ...pendiente, resumenEvaluacion: { ...pendiente.resumenEvaluacion, ...dato },
            }).success).toBe(false);
        }
    });

    test.each(['PENDIENTE', 'RECHAZADA', 'BAJA'])('el resumen de una %s muestra alias y presentación sin contactos', async estado => {
        primera.personaColaboradora.presentacion = 'Experiencia en pruebas';
        primera.estado = estado;
        const dto = (await consultar('GET', ruta())).body.find(p => p.id === primera.id);
        expect(dto).toMatchObject({ personaId: null, personaColaboradora: null });
        expect(dto.resumenEvaluacion).toEqual({ habilidades: [{ codigo: 'react', titulo: 'React' }], nombreFantasia: 'Ana', presentacion: 'Experiencia en pruebas' });
        expect(postulacionColectivoResponseSchema.safeParse(dto).success).toBe(true);
        expect(postulacionColectivoResponseSchema.safeParse({
            ...dto, resumenEvaluacion: { ...dto.resumenEvaluacion, mediosDeContacto: [] },
        }).success).toBe(false);
    });

    test('devuelve lista vacía si el colectivo no tiene postulaciones', async () => {
        repository.findByProyectoIds.mockResolvedValueOnce([]);
        expect(await consultar('GET', ruta())).toEqual({ status: 200, body: [] });
    });

    test.each([['aceptacion', 'ACEPTADA'], ['rechazo', 'RECHAZADA']])('%s sin body guarda la decisión y devuelve fecha de revisión', async (accion, estado) => {
        const { status, body } = await consultar('PATCH', `${ruta()}/${primera.id}/${accion}`);

        expect(status).toBe(200);
        expect(body).toMatchObject({ id: primera.id, estado, fechaRevision: primera.fechaRevision.toISOString() });
        expect(postulacionColectivoResponseSchema.safeParse(body).success).toBe(true);
        expect(repository.save).toHaveBeenCalledWith(primera);
        const listado = await consultar('GET', ruta());
        expect(listado.body.find(p => p.id === primera.id).estado).toBe(estado);
        if (estado === 'ACEPTADA') {
            expect(body.personaColaboradora.nombre).toBe('Nombre privado');
        } else {
            expect(body).toMatchObject({ personaId: null, personaColaboradora: null });
            expect(JSON.stringify(body)).not.toMatch(/privado|mediosDeContacto/);
        }
    });

    test.each(['aceptacion', 'rechazo'])('solo una %s aceptada revela la persona anónima al colectivo', async accion => {
        const { status, body } = await consultar('PATCH', `${ruta()}/${segunda.id}/${accion}`);

        expect(status).toBe(200);
        expect(body.esAnonima).toBe(true);
        if (accion === 'aceptacion') {
            expect(body.personaId).toBe(segunda.personaColaboradora.id);
            expect(body.personaColaboradora.mediosDeContacto[0].valor).toBe('privado@example.com');
        } else {
            expect(body).toMatchObject({ personaId: null, personaColaboradora: null });
        }
    });

    test.each([false, true])('el colectivo recibe datos y contactos solo tras aceptar, con anonimato %s', async esAnonima => {
        personaNueva.agregarCuenta({ nombreUsuario: 'dani', tipo: 'GITHUB' });
        personaNueva.actualizarDatos({ pronombres: ['ella'], presentacion: 'Desarrollo web' });
        const creada = await consultar('POST', rutaPersona(), { ...datosPostulacion(), esAnonima });
        expect(creada.status).toBe(201);
        expect(creada.body).not.toHaveProperty('personaColaboradora');
        const pendiente = (await consultar('GET', ruta())).body.find(p => p.id === creada.body.id);
        expect(pendiente).toMatchObject({ personaId: null, personaColaboradora: null });
        expect(pendiente.resumenEvaluacion).toEqual({ habilidades: [{ codigo: 'react', titulo: 'React' }], nombreFantasia: 'Dani', presentacion: 'Desarrollo web' });
        expect(postulacionColectivoResponseSchema.safeParse({
            ...pendiente, resumenEvaluacion: { ...pendiente.resumenEvaluacion, habilidades: [{ codigo: 'react', titulo: 'React', nombre: 'Nombre privado' }] },
        }).success).toBe(false);
        expect(JSON.stringify(pendiente)).not.toMatch(/Nombre privado|Apellido privado|privado@example.com|nombreUsuario|mediosDeContacto/);
        expect(creada.body).not.toHaveProperty('resumenEvaluacion');
        expect(postulacionColectivoResponseSchema.safeParse({ ...pendiente, personaId: personaNueva.id }).success).toBe(false);

        const aceptacion = await consultar('PATCH', `${ruta()}/${creada.body.id}/aceptacion`);

        expect(aceptacion.status).toBe(200);
        expect(aceptacion.body).toMatchObject({ personaId: personaNueva.id, esAnonima, estado: 'ACEPTADA' });
        expect(aceptacion.body.personaColaboradora).toEqual({
            id: personaNueva.id, nombreFantasia: 'Dani', nombre: 'Nombre privado', apellido: 'Apellido privado',
            pronombres: ['ella'], presentacion: 'Desarrollo web', aceptaMensajeriaInterna: false,
            cuentas: [{ nombreUsuario: 'dani', tipo: 'GITHUB' }],
            habilidades: [{ titulo: 'React', codigo: 'react', descripcion: 'Interfaces' }],
            mediosDeContacto: [{ id: personaNueva.mediosDeContacto[0].id, tipo: 'EMAIL', valor: 'privado@example.com' }],
        });
        expect(postulacionColectivoResponseSchema.safeParse(aceptacion.body).success).toBe(true);
        expect(postulacionColectivoResponseSchema.safeParse({ ...aceptacion.body, personaColaboradora: null }).success).toBe(false);
        const aceptada = (await consultar('GET', ruta())).body.find(p => p.id === creada.body.id);
        expect(aceptada).toEqual(aceptacion.body);
        const otro = await consultar('GET', ruta(otroColectivo.id));
        expect(otro.body.some(p => p.id === creada.body.id)).toBe(false);
        expect(JSON.stringify(otro.body)).not.toContain(personaNueva.id);
        const proyecto = await consultar('GET', `/api/proyectos/${perfil.proyecto.id}`);
        const publica = proyecto.body.perfiles[0].postulacionesAceptadas[0];
        expect(postulacionAceptadaPublicaResponseSchema.safeParse(publica).success).toBe(true);
        expect(publica.personaId).toBe(esAnonima ? null : personaNueva.id);
        expect(publica.personaPublica).toEqual(esAnonima ? null : { id: personaNueva.id, nombreFantasia: 'Dani' });
        expect(postulacionAceptadaPublicaResponseSchema.safeParse({ ...publica, personaPublica: { id: personaNueva.id, nombreFantasia: 'Dani', mediosDeContacto: [] } }).success).toBe(false);
        expect(postulacionAceptadaPublicaResponseSchema.safeParse({ ...publica, personaId: esAnonima ? personaNueva.id : randomUUID() }).success).toBe(false);
        expect(publica).not.toHaveProperty('personaColaboradora');
        expect(publica).not.toHaveProperty('resumenEvaluacion');
        expect(JSON.stringify(proyecto.body)).not.toMatch(/privado|mediosDeContacto/);
    });

    test('los cupos y nombres de perfil públicos se mantienen actuales en proyecto, catálogo y perfiles', async () => {
        const proyectoId = perfil.proyecto.id;
        const rutas = [`/api/proyectos/${proyectoId}`, '/api/proyectos', `/api/proyectos/${proyectoId}/perfiles`, `/api/proyectos/${proyectoId}/perfiles/${perfil.id}`];
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        primera.personaColaboradora.nombreFantasia = 'Perfil actualizado';
        for (const path of rutas) {
            const respuesta = await consultar('GET', path);
            const publico = path === '/api/proyectos' ? respuesta.body.find(p => p.id === proyectoId).perfiles[0]
                : path.endsWith('/perfiles') ? respuesta.body[0] : respuesta.body.perfiles?.[0] ?? respuesta.body;
            expect(publico.cuposDisponibles).toBe(0);
            expect(publico.postulacionesAceptadas[0].personaPublica).toEqual({ id: primera.personaColaboradora.id, nombreFantasia: 'Perfil actualizado' });
            expect(JSON.stringify(publico)).not.toMatch(/Nombre privado|Apellido privado|privado@example.com|mediosDeContacto/);
        }
        await consultar('PATCH', `${ruta()}/${primera.id}/baja`);
        const liberado = await consultar('GET', `/api/proyectos/${proyectoId}`);
        expect(liberado.body.perfiles[0]).toMatchObject({ cuposDisponibles: 1, postulacionesAceptadas: [] });
        await consultar('PATCH', `${ruta()}/${segunda.id}/aceptacion`);
        const anonima = await consultar('GET', `/api/proyectos/${proyectoId}`);
        expect(anonima.body.perfiles[0].cuposDisponibles).toBe(0);
        expect(anonima.body.perfiles[0].postulacionesAceptadas[0]).toMatchObject({ personaId: null, personaPublica: null, esAnonima: true });
        expect(JSON.stringify(anonima.body)).not.toContain(segunda.personaColaboradora.nombreFantasia);
    });

    test('las consultas del colectivo muestran datos actuales y permiten contactos vacíos', async () => {
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        const persona = primera.personaColaboradora;
        persona.actualizarDatos({ nombre: 'Nombre actualizado' });
        persona.mediosDeContacto = [];

        const actual = (await consultar('GET', ruta())).body.find(p => p.id === primera.id);

        expect(actual.personaColaboradora.nombre).toBe('Nombre actualizado');
        expect(actual.personaColaboradora.mediosDeContacto).toEqual([]);
        expect(postulacionColectivoResponseSchema.safeParse(actual).success).toBe(true);
        expect(JSON.stringify(actual)).not.toContain('privado@example.com');
    });

    test.each(['colectivo', 'persona'])('la baja iniciada por %s conserva la información habilitada por otra aceptación del colectivo', async actor => {
        // Dos proyectos del mismo colectivo, con la misma persona aceptada en ambos.
        const otroProyecto = ajena.perfil.proyecto;
        otroProyecto.colectivo = colectivo;
        const otra = await consultar('POST', rutaPersona(primera.personaColaboradora.id), {
            proyectoId: otroProyecto.id, perfilId: ajena.perfil.id, esAnonima: true,
        });
        expect(otra.status).toBe(201);
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        await consultar('PATCH', `${ruta()}/${otra.body.id}/aceptacion`);

        const baja = await consultar('DELETE', actor === 'colectivo' ? rutaParticipante() : rutaParticipacionPropia());

        expect(baja.status).toBe(200);
        const listado = (await consultar('GET', ruta())).body;
        expect(listado.find(p => p.id === primera.id)).toMatchObject({ estado: 'BAJA', personaId: null, personaColaboradora: null });
        const vigente = listado.find(p => p.id === otra.body.id);
        expect(vigente).toMatchObject({ estado: 'ACEPTADA', personaId: primera.personaColaboradora.id });
        expect(vigente.personaColaboradora.mediosDeContacto[0].valor).toBe('privado@example.com');
        const ultimaBaja = await consultar('DELETE', actor === 'colectivo'
            ? rutaParticipante(colectivo.id, otroProyecto.id)
            : rutaParticipacionPropia(primera.personaColaboradora.id, otroProyecto.id));
        expect(ultimaBaja.status).toBe(200);
        const final = (await consultar('GET', ruta())).body;
        for (const dto of final) expect(dto).toMatchObject({ personaId: null, personaColaboradora: null });
    });

    test('responde 409 si no queda cupo, conserva la pendiente y permite rechazarla', async () => {
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        repository.save.mockClear();

        const resultado = await consultar('PATCH', `${ruta()}/${segunda.id}/aceptacion`);

        expect(resultado.status).toBe(409);
        expect(resultado.body.message).toMatch(/límite/);
        expect(segunda.estado).toBe('PENDIENTE');
        expect(repository.save).not.toHaveBeenCalled();
        expect((await consultar('PATCH', `${ruta()}/${segunda.id}/rechazo`)).status).toBe(200);
    });

    test.each(['aceptacion', 'rechazo'])('responde 409 al intentar una %s sobre una postulación revisada', async accion => {
        await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
        repository.save.mockClear();

        expect((await consultar('PATCH', `${ruta()}/${primera.id}/${accion}`)).status).toBe(409);
        expect(repository.save).not.toHaveBeenCalled();
    });

    test.each(['aceptacion', 'rechazo'])('responde 409 para una %s sobre una postulación de otro colectivo', async accion => {
        expect((await consultar('PATCH', `${ruta()}/${ajena.id}/${accion}`)).status).toBe(409);
        expect(ajena.estado).toBe('PENDIENTE');
        expect(repository.save).not.toHaveBeenCalled();
    });

    test.each(['aceptacion', 'rechazo'])('responde 404 si la postulación a revisar mediante %s no existe', async accion => {
        expect((await consultar('PATCH', `${ruta()}/${randomUUID()}/${accion}`)).status).toBe(404);
        expect(repository.save).not.toHaveBeenCalled();
    });

    test.each([['GET', ''], ['PATCH', '/aceptacion'], ['PATCH', '/rechazo']])('responde 404 para colectivo inexistente en %s %s', async (method, accion) => {
        const path = accion ? `${ruta(randomUUID())}/${primera.id}${accion}` : ruta(randomUUID());
        expect((await consultar(method, path)).status).toBe(404);
        expect(repository.findById).not.toHaveBeenCalled();
    });

    test.each([['GET', ''], ['PATCH', '/aceptacion'], ['PATCH', '/rechazo']])('valida el UUID del colectivo en %s %s antes de llamar al servicio', async (method, accion) => {
        const path = accion ? `${ruta('invalido')}/${primera.id}${accion}` : ruta('invalido');
        const { status, body } = await consultar(method, path);

        expect(status).toBe(400);
        expect(body).toMatchObject({ error: 'ValidationError', errores: expect.any(Array), timestamp: expect.any(String) });
        expect(colectivoService.obtenerColectivoPorId).not.toHaveBeenCalled();
    });

    test.each(['aceptacion', 'rechazo'])('valida el UUID de la postulación para %s', async accion => {
        expect((await consultar('PATCH', `${ruta()}/invalido/${accion}`)).status).toBe(400);
        expect(repository.findById).not.toHaveBeenCalled();
    });

    describe('permisos', () => {
        test('la bandeja propia exige sesión y rechaza otra persona o un colectivo antes de consultar datos', async () => {
            expect((await consultar('GET', rutaPersona(), undefined, null)).status).toBe(401);
            expect((await consultar('GET', rutaPersona(), undefined, cookieDeColaboradora(primera.personaColaboradora.id))).status).toBe(403);
            expect((await consultar('GET', rutaPersona(), undefined, cookieDeColectivo(personaNueva.id))).status).toBe(403);
            expect(repository.findByPersonaId).not.toHaveBeenCalled();
            expect(colaboradorService.obtenerColaboradorPorId).not.toHaveBeenCalled();
        });

        test('otra sesión no puede dar de baja las participaciones de una persona', async () => {
            await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`);
            const path = rutaParticipacionPropia();
            expect((await consultar('DELETE', path, undefined, null)).status).toBe(401);
            expect((await consultar('DELETE', path, undefined, cookieDeColaboradora(personaNueva.id))).status).toBe(403);
            expect((await consultar('DELETE', path, undefined, cookieDeColectivo(primera.personaColaboradora.id))).status).toBe(403);
            expect(primera.estado).toBe('ACEPTADA');
            expect(repository.guardarBajas).not.toHaveBeenCalled();
        });

        test('la bandeja del colectivo exige sesión (401) y que sea la del mismo colectivo (403)', async () => {
            expect((await consultar('GET', ruta(), undefined, null)).status).toBe(401);
            expect((await consultar('GET', ruta(), undefined, cookieDeColectivo(otroColectivo.id))).status).toBe(403);
            expect((await consultar('PATCH', `${ruta()}/${primera.id}/aceptacion`, undefined, cookieDeColaboradora(colectivo.id))).status).toBe(403);
            expect(primera.estado).toBe('PENDIENTE');
            expect(repository.save).not.toHaveBeenCalled();
        });

        test('una persona solo puede postularse por sí misma', async () => {
            expect((await consultar('POST', rutaPersona(), datosPostulacion(), null)).status).toBe(401);
            expect((await consultar('POST', rutaPersona(), datosPostulacion(), cookieDeColaboradora(randomUUID()))).status).toBe(403);
            expect((await consultar('POST', rutaPersona(), datosPostulacion(), cookieDeColectivo(personaNueva.id))).status).toBe(403);
            expect(repository.save).not.toHaveBeenCalled();
        });

        test('solo el colectivo dueño puede cerrar el proyecto', async () => {
            const path = `/api/proyectos/${perfil.proyecto.id}/cierre`;
            expect((await consultar('PATCH', path, undefined, null)).status).toBe(401);
            expect((await consultar('PATCH', path, undefined, cookieDeColectivo(otroColectivo.id))).status).toBe(403);
            expect(perfil.proyecto.estaCerrado()).toBe(false);
        });

        test('los GET públicos de proyectos no piden sesión', async () => {
            expect((await consultar('GET', `/api/proyectos/${perfil.proyecto.id}`, undefined, null)).status).toBe(200);
            expect((await consultar('GET', `/api/proyectos/${perfil.proyecto.id}/perfiles`, undefined, null)).status).toBe(200);
        });
    });
});

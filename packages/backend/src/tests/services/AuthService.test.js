import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AuthService } from '../../services/AuthService.js';
import { Usuario } from '../../domain/Usuario.js';
import { RolUsuario } from '../../domain/enums/RolUsuario.js';
import { ConflictError } from '../../domain/errors/ConflictError.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { CredencialesInvalidasError, NoAutenticadoError } from '../../domain/errors/AuthErrors.js';

const configuracion = { secreto: 'secreto-de-test-con-mas-de-32-caracteres', expiracionSegundos: 60, rondasHash: 4 };

const crearRepoEnMemoria = () => {
    const usuarios = [];
    return {
        usuarios,
        save: jest.fn(async usuario => { usuarios.push(usuario); return usuario; }),
        findById: jest.fn(async id => usuarios.find(u => u.id === id) ?? null),
        findByEmail: jest.fn(async email => usuarios.find(u => u.email === Usuario.normalizarEmail(email)) ?? null),
    };
};

describe('AuthService', () => {
    let repo, colectivoService, colaboradorService, service, colectivoId, personaId;
    const datosColectivo = { nombre: 'Comedor Los Pibes', descripcion: 'Cocinamos para el barrio', tipo: 'comedor' };
    const datosPersona = { nombre: 'Ada', habilidades: ['react'] };

    beforeEach(() => {
        colectivoId = randomUUID();
        personaId = randomUUID();
        repo = crearRepoEnMemoria();
        // El id lo genera el alta del actor, nunca el cliente.
        colectivoService = {
            cargarColectivo: jest.fn(async datos => ({ id: colectivoId, ...datos })),
            eliminarColectivo: jest.fn(async () => {}),
        };
        colaboradorService = {
            crearColaborador: jest.fn(async datos => ({ id: personaId, ...datos })),
            eliminarColaborador: jest.fn(async () => {}),
        };
        service = new AuthService(repo, colectivoService, colaboradorService, configuracion);
    });

    const registrarColectivo = (datos = {}) => service.registrar({
        email: 'Colectivo@Ejemplo.org', password: 'clave-segura', rol: RolUsuario.COLECTIVO, colectivo: datosColectivo, ...datos,
    });
    const registrarPersona = () => service.registrar({
        email: 'ada@ejemplo.org', password: 'clave-segura', rol: RolUsuario.COLABORADORA, persona: datosPersona,
    });

    describe('registrar', () => {
        test('crea el colectivo y su usuario, guarda el hash y devuelve un token del colectivo nuevo', async () => {
            const { usuario, token } = await registrarColectivo();

            expect(colectivoService.cargarColectivo).toHaveBeenCalledWith(datosColectivo);
            expect(usuario).toMatchObject({ email: 'colectivo@ejemplo.org', rol: 'COLECTIVO', actorId: colectivoId });
            expect(usuario.passwordHash).not.toBe('clave-segura');
            expect(repo.usuarios).toEqual([usuario]);
            expect(jwt.verify(token, configuracion.secreto)).toMatchObject({ sub: usuario.id, rol: 'COLECTIVO', actorId: colectivoId });
        });

        test('con rol COLABORADORA crea la persona y no un colectivo', async () => {
            const { usuario } = await registrarPersona();

            expect(colaboradorService.crearColaborador).toHaveBeenCalledWith(expect.objectContaining(datosPersona));
            expect(colectivoService.cargarColectivo).not.toHaveBeenCalled();
            expect(usuario).toMatchObject({ rol: 'COLABORADORA', actorId: personaId });
        });

        describe('email de la cuenta como medio de contacto', () => {
            const registrarPersonaCon = (persona, email = 'Ada@Ejemplo.org') => service.registrar({
                email, password: 'clave-segura', rol: RolUsuario.COLABORADORA, persona,
            });
            const mediosEnviados = () => colaboradorService.crearColaborador.mock.calls[0][0].mediosDeContacto;

            test('sin medios cargados agrega el email de la cuenta normalizado como EMAIL', async () => {
                await registrarPersonaCon(datosPersona);

                expect(mediosEnviados()).toEqual([{ tipo: 'EMAIL', valor: 'ada@ejemplo.org' }]);
                expect(datosPersona).not.toHaveProperty('mediosDeContacto');
            });

            test('conserva los medios que cargó la persona y suma el email de la cuenta al final', async () => {
                const whatsapp = { tipo: 'WHATSAPP', valor: '+5491112345678' };
                const otroEmail = { tipo: 'EMAIL', valor: 'personal@ejemplo.org' };

                await registrarPersonaCon({ ...datosPersona, mediosDeContacto: [whatsapp, otroEmail] });

                expect(mediosEnviados()).toEqual([whatsapp, otroEmail, { tipo: 'EMAIL', valor: 'ada@ejemplo.org' }]);
            });

            test('no lo duplica si ya lo cargó como EMAIL, aunque cambien mayúsculas o espacios', async () => {
                const mismoEmail = { tipo: 'EMAIL', valor: ' ADA@ejemplo.org ' };

                await registrarPersonaCon({ ...datosPersona, mediosDeContacto: [mismoEmail] });

                expect(mediosEnviados()).toEqual([mismoEmail]);
            });

            test('el registro de un colectivo no recibe medios de contacto', async () => {
                await registrarColectivo();

                expect(colectivoService.cargarColectivo).toHaveBeenCalledWith(datosColectivo);
            });
        });

        test('rechaza un email ya registrado sin crear otro actor', async () => {
            await registrarColectivo();
            colectivoService.cargarColectivo.mockClear();

            await expect(registrarColectivo({ email: 'COLECTIVO@ejemplo.org' })).rejects.toThrow(ConflictError);
            expect(colectivoService.cargarColectivo).not.toHaveBeenCalled();
        });

        test('si los datos del actor son inválidos propaga el error y no guarda el usuario', async () => {
            colectivoService.cargarColectivo.mockRejectedValue(new NotFoundError('No se encontró el tipo de colectivo'));

            await expect(registrarColectivo()).rejects.toThrow(NotFoundError);
            expect(repo.save).not.toHaveBeenCalled();
        });

        test('si no se puede guardar el usuario borra el actor recién creado', async () => {
            repo.save.mockRejectedValue(new ConflictError('Ya existe un usuario con esos datos.'));

            await expect(registrarColectivo()).rejects.toThrow(ConflictError);
            expect(colectivoService.eliminarColectivo).toHaveBeenCalledWith(colectivoId);
        });

        test('si además falla el borrado del actor informa el error original del registro', async () => {
            const consola = jest.spyOn(console, 'error').mockImplementation(() => {});
            repo.save.mockRejectedValue(new ConflictError('Ya existe un usuario con esos datos.'));
            colaboradorService.eliminarColaborador.mockRejectedValue(new Error('Mongo no responde'));

            await expect(registrarPersona()).rejects.toThrow(ConflictError);
            expect(colaboradorService.eliminarColaborador).toHaveBeenCalledWith(personaId);
            expect(consola).toHaveBeenCalled();
            consola.mockRestore();
        });
    });

    describe('iniciarSesion', () => {
        test('devuelve usuario y token con credenciales correctas', async () => {
            await registrarColectivo();
            const { usuario, token } = await service.iniciarSesion({ email: 'colectivo@ejemplo.org', password: 'clave-segura' });

            expect(usuario.actorId).toBe(colectivoId);
            expect(service.verificarToken(token)).toEqual({ id: usuario.id, rol: 'COLECTIVO', actorId: colectivoId });
        });

        test.each([
            ['contraseña incorrecta', 'colectivo@ejemplo.org', 'otra-clave'],
            ['email inexistente', 'nadie@ejemplo.org', 'clave-segura'],
        ])('falla con el mismo error ante %s', async (_, email, password) => {
            await registrarColectivo();
            await expect(service.iniciarSesion({ email, password })).rejects.toThrow(CredencialesInvalidasError);
        });
    });

    describe('verificarToken', () => {
        test('sin token lanza 401', () => {
            expect(() => service.verificarToken(undefined)).toThrow(NoAutenticadoError);
        });

        test('token firmado con otro secreto lanza 401', () => {
            const falso = jwt.sign({ sub: 'x', rol: 'COLECTIVO', actorId: 'y' }, 'otro-secreto-cualquiera-de-32-caracteres!!');
            expect(() => service.verificarToken(falso)).toThrow(NoAutenticadoError);
        });

        test('token vencido lanza 401', () => {
            const vencido = jwt.sign({ sub: 'x', rol: 'COLECTIVO', actorId: 'y', exp: Math.floor(Date.now() / 1000) - 10 }, configuracion.secreto);
            expect(() => service.verificarToken(vencido)).toThrow(NoAutenticadoError);
        });
    });
});

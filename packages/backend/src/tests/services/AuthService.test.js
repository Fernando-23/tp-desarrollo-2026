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
        existePorActorId: jest.fn(async actorId => usuarios.some(u => u.actorId === actorId)),
    };
};

describe('AuthService', () => {
    let repo, colectivoService, colaboradorService, service, colectivoId;

    beforeEach(() => {
        colectivoId = randomUUID();
        repo = crearRepoEnMemoria();
        colectivoService = { obtenerColectivoPorId: jest.fn(async id => ({ id })) };
        colaboradorService = { obtenerColaboradorPorId: jest.fn(async id => ({ id })) };
        service = new AuthService(repo, colectivoService, colaboradorService, configuracion);
    });

    const registrarColectivo = (datos = {}) => service.registrar({
        email: 'Colectivo@Ejemplo.org', password: 'clave-segura', rol: RolUsuario.COLECTIVO, actorId: colectivoId, ...datos,
    });

    describe('registrar', () => {
        test('guarda el hash (no la contraseña) y devuelve un token del actor', async () => {
            const { usuario, token } = await registrarColectivo();

            expect(usuario.email).toBe('colectivo@ejemplo.org');
            expect(usuario.passwordHash).not.toBe('clave-segura');
            expect(colectivoService.obtenerColectivoPorId).toHaveBeenCalledWith(colectivoId);
            expect(jwt.verify(token, configuracion.secreto)).toMatchObject({ sub: usuario.id, rol: 'COLECTIVO', actorId: colectivoId });
        });

        test('verifica la persona colaboradora cuando el rol es COLABORADORA', async () => {
            const personaId = randomUUID();
            await service.registrar({ email: 'ada@ejemplo.org', password: 'clave-segura', rol: RolUsuario.COLABORADORA, actorId: personaId });

            expect(colaboradorService.obtenerColaboradorPorId).toHaveBeenCalledWith(personaId);
            expect(colectivoService.obtenerColectivoPorId).not.toHaveBeenCalled();
        });

        test('rechaza un email ya registrado', async () => {
            await registrarColectivo();
            await expect(registrarColectivo({ actorId: randomUUID() })).rejects.toThrow(ConflictError);
        });

        test('rechaza un actor que ya tiene usuario', async () => {
            await registrarColectivo();
            await expect(registrarColectivo({ email: 'otro@ejemplo.org' })).rejects.toThrow(ConflictError);
        });

        test('propaga el 404 si el actor no existe y no guarda nada', async () => {
            colectivoService.obtenerColectivoPorId.mockRejectedValue(new NotFoundError('Colectivo no encontrado'));

            await expect(registrarColectivo()).rejects.toThrow(NotFoundError);
            expect(repo.save).not.toHaveBeenCalled();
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

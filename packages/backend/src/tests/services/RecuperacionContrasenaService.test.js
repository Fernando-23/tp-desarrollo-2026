import { beforeEach, describe, expect, jest, test, afterEach } from '@jest/globals';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AuthService } from '../../services/AuthService.js';
import { RecuperacionContrasenaService, hashToken } from '../../services/RecuperacionContrasenaService.js';
import { Usuario } from '../../domain/Usuario.js';
import { RolUsuario } from '../../domain/enums/RolUsuario.js';
import { EnlaceRecuperacionInvalidoError } from '../../domain/errors/AuthErrors.js';
import { armarEmailRecuperacion } from '../../integrations/notificaciones/plantillaEmailRecuperacion.js';
import { cargarConfiguracionRecuperacion } from '../../config/recuperacionContrasena.js';

const configuracionAuth = { secreto: 'secreto-de-test-con-mas-de-32-caracteres', expiracionSegundos: 60, rondasHash: 4 };
const configuracion = { appUrl: 'https://app.ejemplo.org', vigenciaMinutos: 10, rondasHash: 4, mostrarEnlaceEnConsola: false };

const crearUsuarios = () => {
    const usuarios = [];
    return {
        usuarios,
        findById: jest.fn(async id => usuarios.find(u => u.id === id) ?? null),
        findByEmail: jest.fn(async email => usuarios.find(u => u.email === Usuario.normalizarEmail(email)) ?? null),
        actualizarPasswordHash: jest.fn(async (id, passwordHash) => {
            const indice = usuarios.findIndex(u => u.id === id);
            usuarios[indice] = new Usuario({ ...usuarios[indice], passwordHash });
        }),
    };
};
const crearPedidos = () => {
    const pedidos = new Map();
    return {
        pedidos,
        buscarPorUsuario: jest.fn(async usuarioId => [...pedidos.values()].find(p => p.usuarioId === usuarioId) ?? null),
        reemplazar: jest.fn(async pedido => {
            for (const [hash, p] of pedidos) if (p.usuarioId === pedido.usuarioId) pedidos.delete(hash);
            pedidos.set(pedido.tokenHash, pedido);
        }),
        consumir: jest.fn(async tokenHash => {
            const pedido = pedidos.get(tokenHash) ?? null;
            pedidos.delete(tokenHash);
            return pedido;
        }),
    };
};
const tokenDe = enviador => enviador.enviarEmail.mock.calls.at(-1)[0].texto.match(/#token=([\w-]+)/)[1];

describe('RecuperacionContrasenaService', () => {
    let usuarios, pedidos, enviador, ahora, service, usuario;

    beforeEach(async () => {
        usuarios = crearUsuarios();
        pedidos = crearPedidos();
        enviador = { enviarEmail: jest.fn(async () => true) };
        ahora = new Date('2026-11-15T12:00:00Z');
        usuario = new Usuario({
            email: 'ada@ejemplo.org', passwordHash: await bcrypt.hash('clave-vieja', 4), rol: RolUsuario.COLABORADORA, actorId: 'persona-1',
        });
        usuarios.usuarios.push(usuario);
        const authService = new AuthService(usuarios, null, null, configuracionAuth);
        service = new RecuperacionContrasenaService(usuarios, pedidos, authService, enviador, configuracion, () => ahora);
    });

    describe('solicitar', () => {
        test('con cuenta existente guarda solo el hash del token, vence en 10 minutos y envía el enlace', async () => {
            expect(await service.solicitar(' Ada@Ejemplo.org ')).toBe(true);

            const email = enviador.enviarEmail.mock.calls[0][0];
            expect(email.destino).toBe('ada@ejemplo.org');
            expect(email.asunto).toMatch(/Restablecé tu contraseña/);
            const token = tokenDe(enviador);
            expect(email.texto).toContain(`https://app.ejemplo.org/restablecer-contrasena#token=${token}`);
            expect(email.html).toContain(`#token=${token}`);
            expect(token.length).toBeGreaterThanOrEqual(43); // 32 bytes en base64url

            const [pedido] = pedidos.pedidos.values();
            expect(pedido).toEqual({
                tokenHash: hashToken(token), usuarioId: usuario.id, creadoEn: ahora,
                venceEn: new Date('2026-11-15T12:10:00Z'),
            });
            expect(pedido.tokenHash).not.toBe(token);
        });

        test('sin cuenta no guarda ni envía nada', async () => {
            expect(await service.solicitar('nadie@ejemplo.org')).toBe(false);
            expect(pedidos.reemplazar).not.toHaveBeenCalled();
            expect(enviador.enviarEmail).not.toHaveBeenCalled();
        });

        test('ignora un segundo pedido dentro del mismo minuto y acepta uno posterior que invalida el anterior', async () => {
            await service.solicitar('ada@ejemplo.org');
            const primero = tokenDe(enviador);

            ahora = new Date(ahora.getTime() + 59_000);
            expect(await service.solicitar('ada@ejemplo.org')).toBe(false);
            expect(enviador.enviarEmail).toHaveBeenCalledTimes(1);

            ahora = new Date(ahora.getTime() + 2_000);
            expect(await service.solicitar('ada@ejemplo.org')).toBe(true);
            const segundo = tokenDe(enviador);
            expect(segundo).not.toBe(primero);
            expect(pedidos.pedidos.size).toBe(1);
            await expect(service.restablecer({ token: primero, password: 'clave-nueva-1' })).rejects.toThrow(EnlaceRecuperacionInvalidoError);
        });

        test('sin proveedor de email muestra el enlace en consola solo si está habilitado', async () => {
            const info = jest.spyOn(console, 'info').mockImplementation(() => {});
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
            const authService = new AuthService(usuarios, null, null, configuracionAuth);
            const sinEmail = new RecuperacionContrasenaService(usuarios, pedidos, authService, null,
                { ...configuracion, mostrarEnlaceEnConsola: true }, () => ahora);
            await sinEmail.solicitar('ada@ejemplo.org');
            expect(info).toHaveBeenCalledWith(expect.stringContaining('/restablecer-contrasena#token='));

            const produccion = new RecuperacionContrasenaService(usuarios, crearPedidos(), authService, null, configuracion, () => ahora);
            await produccion.solicitar('ada@ejemplo.org');
            expect(info).toHaveBeenCalledTimes(1);
            expect(warn).toHaveBeenCalledWith(expect.not.stringContaining('token'));
            info.mockRestore();
            warn.mockRestore();
        });
    });

    describe('restablecer', () => {
        test('cambia la contraseña, consume el enlace y devuelve una sesión del usuario', async () => {
            await service.solicitar('ada@ejemplo.org');
            const token = tokenDe(enviador);

            const sesion = await service.restablecer({ token, password: 'clave-nueva-1' });

            const guardado = usuarios.usuarios[0];
            expect(await bcrypt.compare('clave-nueva-1', guardado.passwordHash)).toBe(true);
            expect(await bcrypt.compare('clave-vieja', guardado.passwordHash)).toBe(false);
            expect(sesion.usuario).toMatchObject({ id: usuario.id, rol: 'COLABORADORA', actorId: 'persona-1' });
            expect(jwt.verify(sesion.token, configuracionAuth.secreto)).toMatchObject({ sub: usuario.id });
            await expect(service.restablecer({ token, password: 'otra-clave-2' })).rejects.toThrow(EnlaceRecuperacionInvalidoError);
        });

        test('rechaza un enlace vencido sin cambiar la contraseña', async () => {
            await service.solicitar('ada@ejemplo.org');
            const token = tokenDe(enviador);
            ahora = new Date(ahora.getTime() + 10 * 60_000);

            await expect(service.restablecer({ token, password: 'clave-nueva-1' })).rejects.toThrow(EnlaceRecuperacionInvalidoError);
            expect(usuarios.actualizarPasswordHash).not.toHaveBeenCalled();
        });

        test('rechaza un token inventado', async () => {
            await expect(service.restablecer({ token: 'inventado', password: 'clave-nueva-1' })).rejects.toMatchObject({ statusCode: 400 });
        });
    });
});

describe('plantilla del email de recuperación', () => {
    test('escapa el enlace en el HTML y lo incluye completo en el texto', () => {
        const { html, texto } = armarEmailRecuperacion('https://app.org/restablecer-contrasena#token=a"b<c', 10);
        expect(html).toContain('token=a&quot;b&lt;c');
        expect(html).not.toContain('a"b<c');
        expect(texto).toContain('https://app.org/restablecer-contrasena#token=a"b<c');
        expect(texto).toContain('vence en 10 minutos');
    });
});

describe('configuración de la recuperación', () => {
    afterEach(() => jest.restoreAllMocks());

    test('usa APP_URL sin barra final, vence en 10 minutos y muestra el enlace en consola solo si se pide', () => {
        const config = cargarConfiguracionRecuperacion({ APP_URL: 'https://app.onrender.com/', RECUPERACION_ENLACE_EN_CONSOLA: 'true' });
        expect(config).toMatchObject({ appUrl: 'https://app.onrender.com', vigenciaMinutos: 10, email: null, mostrarEnlaceEnConsola: true });
    });

    test('sin APP_URL usa el primer origen permitido; por defecto nunca loguea el enlace', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const config = cargarConfiguracionRecuperacion({ ALLOWED_ORIGINS: 'https://a.org, https://b.org' });
        expect(config).toMatchObject({ appUrl: 'https://a.org', mostrarEnlaceEnConsola: false });
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('Sin proveedor de email'));
    });

    test('toma el proveedor de email aunque las notificaciones externas estén apagadas', () => {
        const config = cargarConfiguracionRecuperacion({
            NOTIFICACIONES_EXTERNAS_HABILITADAS: 'false', BREVO_API_KEY: 'xkeysib-abc', BREVO_REMITENTE_EMAIL: 'hola@app.org',
        });
        expect(config.email).toMatchObject({ proveedor: 'brevo', remitente: { email: 'hola@app.org' } });
    });
});

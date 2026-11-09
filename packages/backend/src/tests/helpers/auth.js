import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AuthService } from '../../services/AuthService.js';
import { crearAutenticacion } from '../../middlewares/Autenticacion.js';
import { RolUsuario } from '../../domain/enums/RolUsuario.js';

// Config de auth solo para tests: secreto fijo y hash barato.
export const CONFIGURACION_AUTH_TEST = {
    secreto: 'secreto-de-test-con-mas-de-32-caracteres',
    expiracionSegundos: 60,
    rondasHash: 4,
    cookie: { nombre: 'cav_token', secure: false },
};

// Middleware real (verifica firma y vencimiento); solo verificarToken se usa, por eso no hace falta repositorio.
export const autenticarDePrueba = crearAutenticacion(new AuthService(null, null, null, CONFIGURACION_AUTH_TEST));

// Header Cookie con un JWT válido, igual al que emite /api/auth/login.
export const cookieDeSesion = (rol, actorId) => {
    const token = jwt.sign({ sub: randomUUID(), rol, actorId }, CONFIGURACION_AUTH_TEST.secreto,
        { algorithm: 'HS256', expiresIn: CONFIGURACION_AUTH_TEST.expiracionSegundos });
    return `${CONFIGURACION_AUTH_TEST.cookie.nombre}=${token}`;
};
export const cookieDeColectivo = id => cookieDeSesion(RolUsuario.COLECTIVO, id);
export const cookieDeColaboradora = id => cookieDeSesion(RolUsuario.COLABORADORA, id);

// Por defecto los tests actúan como dueños del recurso de la URL:
// /api/colectivos/:id/... → sesión de ese colectivo; /api/colaboradores/:id/... → sesión de esa persona.
// Así los tests de negocio siguen probando su regla y los de permisos pasan la cookie explícita.
export const cookieDelDuenioDeRuta = path => {
    const [, recurso, id] = path.match(/^\/api\/(colectivos|colaboradores)\/([^/?]+)/) ?? [];
    if (recurso === 'colectivos') return cookieDeColectivo(id);
    if (recurso === 'colaboradores') return cookieDeColaboradora(id);
    return undefined;
};

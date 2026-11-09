import { NOMBRE_COOKIE_AUTH } from "../config/auth.js";
import { AccesoDenegadoError, NoAutenticadoError } from "../domain/errors/AuthErrors.js";

// Lee el JWT de la cookie httpOnly y deja la identidad en req.usuario = { id, rol, actorId }.
// Los errores se lanzan: Express 5 los deriva al errorHandler (401).
export const crearAutenticacion = (authService, nombreCookie = NOMBRE_COOKIE_AUTH) =>
    (req, res, next) => {
        req.usuario = authService.verificarToken(req.cookies?.[nombreCookie]);
        next();
    };

// Se usa DESPUÉS de autenticar. 403 si el rol del usuario no está entre los permitidos.
export const requerirRol = (...roles) => (req, res, next) => {
    if (!req.usuario) throw new NoAutenticadoError();
    if (!roles.includes(req.usuario.rol)) throw new AccesoDenegadoError();
    next();
};

// Se usa DESPUÉS de autenticar. 403 si el :param de la ruta no es el actor del usuario
// (ej: requerirMismoActor("colectivoId") en /colectivos/:colectivoId/...).
export const requerirMismoActor = (param) => (req, res, next) => {
    if (!req.usuario) throw new NoAutenticadoError();
    if (req.params[param] !== req.usuario.actorId) throw new AccesoDenegadoError();
    next();
};

import { NOMBRE_COOKIE_AUTH } from "../config/auth.js";
import { AccesoDenegadoError, NoAutenticadoError } from "../domain/errors/AuthErrors.js";
import { ProyectoDeOtroColectivoError } from "../domain/errors/ProyectoErrors.js";
import { RolUsuario } from "../domain/enums/RolUsuario.js";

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

// Se usa DESPUÉS de autenticar. Para rutas de un proyecto que no llevan :colectivoId en la URL
// (ej: /proyectos/:id/cierre): busca el proyecto (404 si no existe) y exige que sea del colectivo logueado.
export const requerirProyectoPropio = (proyectoService, param) => async (req, res, next) => {
    if (!req.usuario) throw new NoAutenticadoError();
    const proyecto = await proyectoService.obtenerProyectoPorId(req.params[param]);
    if (proyecto.colectivo.id !== req.usuario.actorId) throw new ProyectoDeOtroColectivoError();
    next();
};

// Cadenas de uso frecuente, para que cada archivo de rutas declare su protección en una línea.
export const soloColectivoPropio = (autenticar, param = "colectivoId") =>
    [autenticar, requerirRol(RolUsuario.COLECTIVO), requerirMismoActor(param)];

export const soloColaboradoraPropia = (autenticar, param) =>
    [autenticar, requerirRol(RolUsuario.COLABORADORA), requerirMismoActor(param)];

export const soloProyectoPropio = (autenticar, proyectoService, param) =>
    [autenticar, requerirRol(RolUsuario.COLECTIVO), requerirProyectoPropio(proyectoService, param)];

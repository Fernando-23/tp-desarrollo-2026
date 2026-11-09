import { loginSchema, registroSchema } from "../schemas/AuthSchema.js";
import { SesionDTO } from "../dto/SesionDTO.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class AuthController {
    constructor(authService, configuracion) {
        this.authService = authService;
        this.configuracion = configuracion;
    }

    registrar = async (req, res) => {
        const validacion = registroSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const { usuario, token } = await this.authService.registrar(validacion.data);
        this._guardarCookie(res, token);
        res.status(201).json(new SesionDTO(usuario));
    };

    iniciarSesion = async (req, res) => {
        const validacion = loginSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const { usuario, token } = await this.authService.iniciarSesion(validacion.data);
        this._guardarCookie(res, token);
        res.status(200).json(new SesionDTO(usuario));
    };

    // El JWT es stateless: cerrar sesión borra la cookie del navegador, el token en sí vence solo.
    cerrarSesion = (req, res) => {
        res.clearCookie(this.configuracion.cookie.nombre, this._opcionesCookie());
        res.status(204).end();
    };

    // Requiere el middleware de autenticación antes (req.usuario).
    obtenerSesion = async (req, res) => {
        const usuario = await this.authService.obtenerUsuario(req.usuario.id);
        res.status(200).json(new SesionDTO(usuario));
    };

    _guardarCookie(res, token) {
        res.cookie(this.configuracion.cookie.nombre, token, {
            ...this._opcionesCookie(),
            maxAge: this.configuracion.expiracionSegundos * 1000,
        });
    }

    _opcionesCookie() {
        return {
            httpOnly: true,          // JS del navegador no la puede leer (protege ante XSS)
            sameSite: "lax",         // no viaja en POST de otros sitios (mitiga CSRF)
            secure: this.configuracion.cookie.secure,
            path: "/",
        };
    }
}

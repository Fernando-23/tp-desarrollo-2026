import { DomainError } from "../domain/errors/DomainError.js";

// Middleware de errores: debe registrarse después de las rutas y tener 4 parámetros.
export function errorHandler(error, req, res, next) {
    if (error instanceof DomainError) {
        return res.status(error.statusCode).json({
            error: error.name,
            message: error.message,
            timestamp: error.timestamp,
            ...(error.errores && { errores: error.errores })
        });
    }

    console.error(error);
    return res.status(500).json({
        error: "InternalServerError",
        message: "Error interno del servidor",
        timestamp: new Date().toISOString()
    });
}

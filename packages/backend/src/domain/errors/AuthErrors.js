import { DomainError } from './DomainError.js';

// 401: no sabemos quién sos (falta la cookie, el token venció o es inválido).
export class NoAutenticadoError extends DomainError {
    constructor(message = "Necesitás iniciar sesión.") {
        super(message, 401);
    }
}

// Mismo mensaje para email inexistente o contraseña incorrecta: no revela qué falló.
export class CredencialesInvalidasError extends DomainError {
    constructor() {
        super("Email o contraseña incorrectos.", 401);
    }
}

// El token del enlace no existe, venció o ya se usó. Mismo mensaje para los tres casos.
export class EnlaceRecuperacionInvalidoError extends DomainError {
    constructor() {
        super("El enlace para restablecer la contraseña venció o ya fue usado. Pedí uno nuevo.", 400);
    }
}

// 403: sabemos quién sos, pero no podés hacer esto.
export class AccesoDenegadoError extends DomainError {
    constructor(message = "No tenés permisos para realizar esta acción.") {
        super(message, 403);
    }
}

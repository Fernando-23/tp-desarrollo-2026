import { NotFoundError } from './NotFoundError.js';

export class ColaboradorNotFoundError extends NotFoundError {
    constructor(colaboradorId) {
        super(`Persona colaboradora con id ${colaboradorId} no encontrada`);
    }
}

export class CuentaNotFoundError extends NotFoundError {
    constructor(nombreUsuario) {
        super(`La cuenta con el usuario ${nombreUsuario} no fue encontrada`);
    }
}

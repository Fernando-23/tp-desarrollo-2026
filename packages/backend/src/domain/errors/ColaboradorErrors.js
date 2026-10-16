import { DomainError } from './DomainError.js';
import { NotFoundError } from './NotFoundError.js';
import { ConflictError } from './ConflictError.js';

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

export class CuentaMissingFieldError extends DomainError {
    constructor(param) {
        super(`Falta el parametro "${param}" para construir la cuenta`);
    }
}

export class CuentaParamInvalidoError extends DomainError {
    constructor(param) {
        super(`Parametro "${param}" invalido`);
    }
}

export class CuentaDuplicadaError extends ConflictError {
    constructor(nombreUsuario, tipo) {
        super(`La cuenta ${tipo} "${nombreUsuario}" ya se encuentra registrada para este colaborador`);
    }
}

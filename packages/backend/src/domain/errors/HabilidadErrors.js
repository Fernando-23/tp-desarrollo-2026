import { DomainError } from './DomainError.js';
import { NotFoundError } from './NotFoundError.js';
import { ConflictError } from './ConflictError.js';

export class HabilidadNotFoundError extends NotFoundError {
    constructor(codigo) {
        super(`Habilidad de codigo ${codigo} no encontrada`);
    }
}

export class HabilidadMissingFieldError extends DomainError {
    constructor(param) {
        super(`Falta el parametro "${param}" para construir la habilidad`);
    }
}

export class HabilidadDuplicadaError extends ConflictError {
    constructor(codigo) {
        super(`Ya existe una habilidad con el codigo "${codigo}"`);
    }
}

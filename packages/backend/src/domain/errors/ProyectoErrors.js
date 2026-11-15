import { DomainError } from './DomainError.js';
import { NotFoundError } from './NotFoundError.js';
import { ConflictError } from './ConflictError.js';

export class ProyectoNotFoundError extends NotFoundError {
    constructor(proyectoId) {
        super(`Proyecto con id ${proyectoId} no encontrado`);
    }
}

export class ProyectoDeOtroColectivoError extends DomainError {
    constructor() {
        super("Solo el colectivo propietario puede editar este proyecto", 403);
    }
}

export class ProyectoCerradoError extends ConflictError {
    constructor(proyectoId) {
        super(`El proyecto con id ${proyectoId} se encuentra cerrado.`);
    }
}

export class ProyectoMissingFieldError extends DomainError {
    constructor(param) {
        super(`Falta el parametro "${param}" para construir el proyecto`);
    }
}

export class ProyectoFechaLimiteInvalidaError extends DomainError {
    constructor() {
        super('La fecha límite debe ser posterior a la fecha actual');
    }
}

export class ProyectoFechaFinBusquedaInvalidaError extends DomainError {
    constructor() {
        super('La fecha de fin de búsqueda debe ser posterior a la fecha actual');
    }
}

export class ProyectoParamInvalidoError extends DomainError {
    constructor(param) {
        super(`Parametro "${param}" invalido`);
    }
}

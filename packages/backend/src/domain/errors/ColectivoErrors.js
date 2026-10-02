import { DomainError } from './DomainError.js';
import { NotFoundError } from './NotFoundError.js';

export class ColectivoNotFoundError extends NotFoundError {
    constructor(id) {
        super(`Colectivo con id ${id} no encontrado`);
    }
}

export class TipoColectivoNotFoundError extends NotFoundError {
    constructor(tipo) {
        super(`No se encontró el tipo de colectivo "${tipo}"`);
    }
}

export class UbicacionNotFoundError extends NotFoundError {
    constructor(nombre, ubicacion) {
        super(`No se encontró ${ubicacion === 'pais' ? 'el pais' : 'la provincia'} "${nombre}"`);
    }
}

export class ColectivoMissingFieldError extends DomainError {
    constructor(param) {
        super(`Falta el parametro "${param}" para construir el colectivo`);
    }
}

export class ColectivoParamInvalidoError extends DomainError {
    constructor(param) {
        super(`Parametro "${param}" invalido`);
    }
}

export class TipoColectivoMissingFieldError extends DomainError {
    constructor(param) {
        super(`Falta el parametro "${param}" para construir el tipo de colectivo`);
    }
}

export class UbicacionMissingFieldError extends DomainError {
    constructor(param, ubicacion) {
        super(`Falta el parametro "${param}" para construir ${ubicacion === 'pais' ? 'el pais' : 'la provincia'}`);
    }
}

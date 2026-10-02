import { NotFoundError } from './NotFoundError.js';

export class HabilidadNotFoundError extends NotFoundError {
    constructor(codigo) {
        super(`Habilidad de codigo ${codigo} no encontrada`);
    }
}

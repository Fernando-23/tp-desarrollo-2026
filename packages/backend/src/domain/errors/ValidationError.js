import { DomainError } from './DomainError.js';

export class ValidationError extends DomainError {
    constructor(issues) {
        super('Datos inválidos');
        this.errores = issues.map(issue => ({
            campo: issue.path.join('.'),
            mensaje: issue.message,
        }));
    }
}

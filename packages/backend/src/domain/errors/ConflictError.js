import {DomainError} from './DomainError.js';

export class ConflictError extends DomainError {
    constructor(message) {
        super(message);
        this.name = this.constructor.name;
    }
}
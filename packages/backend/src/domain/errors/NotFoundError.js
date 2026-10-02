import { DomainError } from './DomainError.js';

export class NotFoundError extends DomainError {
    constructor(message) {
        super(message, 404);
    }
}

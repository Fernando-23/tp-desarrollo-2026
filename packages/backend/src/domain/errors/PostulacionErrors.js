import { NotFoundError } from "./NotFoundError.js";

export class PostulacionNotFoundError extends NotFoundError {
    constructor(postulacionId) {
        super(`Postulación con id ${postulacionId} no encontrada`);
    }
}

import { NotFoundError } from "./NotFoundError.js";

export class ColaboracionNotFoundError extends NotFoundError {
    constructor(id) {
        super(`Colaboración con id ${id} no encontrada`);
    }
}
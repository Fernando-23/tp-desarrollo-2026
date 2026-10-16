import { NotFoundError } from "./NotFoundError.js";

export class PerfilNotFoundError extends NotFoundError{
    constructor(perfilId) {
        super(`Perfil con id ${perfilId} no encontrado.`);
    }
}
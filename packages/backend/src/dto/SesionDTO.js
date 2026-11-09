// Datos públicos de la sesión. Nunca incluye el hash ni el token (el token viaja solo en la cookie).
export class SesionDTO {
    constructor(usuario) {
        this.id = usuario.id;
        this.email = usuario.email;
        this.rol = usuario.rol;
        this.actorId = usuario.actorId;
    }
}

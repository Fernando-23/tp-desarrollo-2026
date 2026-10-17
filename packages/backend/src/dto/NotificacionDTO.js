export class NotificacionDTO {
    constructor(notificacion) {
        this.id = notificacion.id;
        this.fecha = notificacion.fecha;
        this.contenido = notificacion.contenido;
        this.colectivoId = notificacion.colectivo.id;
        this.personaId = notificacion.personaColaboradora.id;
        this.proyectoId = notificacion.perfil.proyecto.id;
        this.perfilId = notificacion.perfil.id;
    }
}

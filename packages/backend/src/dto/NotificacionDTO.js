export class NotificacionDTO {
    constructor(notificacion) {
        this.id = notificacion.id;
        this.fecha = notificacion.fecha;
        this.contenido = notificacion.contenido;
        this.colectivoId = notificacion.colectivoId ?? notificacion.colectivo.id;
        this.personaId = notificacion.personaColaboradoraId ?? notificacion.personaColaboradora.id;
        this.proyectoId = notificacion.proyectoId ?? notificacion.perfil.proyecto.id;
        this.perfilId = notificacion.perfilId ?? notificacion.perfil.id;
    }
}

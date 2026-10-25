export class PostulacionDTO {
    constructor(postulacion) {
        this.id = postulacion.id;
        this.personaId = postulacion.esAnonima ? null : postulacion.personaColaboradora.id;
        this.proyectoId = postulacion.perfil.proyecto.id;
        this.perfilId = postulacion.perfil.id;
        this.fechaPostulacion = postulacion.fechaPostulacion;
        this.fechaRevision = postulacion.fechaRevision;
        this.estado = postulacion.estado;
        this.esAnonima = postulacion.esAnonima;
        this.fechaBaja = postulacion.fechaBaja;
        this.origenBaja = postulacion.origenBaja;
    }
}

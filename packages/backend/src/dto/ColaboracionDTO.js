export class ColaboracionDTO {
    constructor(colaboracion) {
        this.id = colaboracion.id;
        this.fechaInscripcion = colaboracion.fechaInscripcion;
        
        // Extraemos solo los IDs para romper la bidireccionalidad
        this.personaId = colaboracion.personaColaboradora?.id || colaboracion.personaColaboradora;
        this.proyectoId = colaboracion.proyecto?.id || colaboracion.proyecto;
    }
}
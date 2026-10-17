export class ColaboracionDTO {
    constructor(colaboracion) {
        this.id = colaboracion.id;
        this.fechaInscripcion = colaboracion.fechaInscripcion;
        this.esAnonima = colaboracion.esAnonima;
        
        // Extraemos solo los IDs para romper la bidireccionalidad

        //una colaboracion anonima no dice de quien es
        this.personaId = colaboracion.esAnonima
        ? null : colaboracion.personaColaboradora?.id || colaboracion.personaColaboradora;

        this.proyectoId = colaboracion.proyecto?.id || colaboracion.proyecto;
    }
}
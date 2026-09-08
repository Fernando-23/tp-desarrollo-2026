export class ProyectoDTO {
    constructor(proyecto) {
        this.id = proyecto.id;
        this.titulo = proyecto.titulo;
        this.descripcion = proyecto.descripcion;
        this.unidadCompromiso = proyecto.unidadCompromiso;
        this.cantidadHoras = proyecto.cantidadHoras;
        this.modalidadesColaboracion = proyecto.modalidadesColaboracion;
        this.estado = proyecto.estado;
        this.fechaAlta = proyecto.fechaAlta;
        this.fechaCierre = proyecto.fechaCierre;
        this.colectivo = proyecto.colectivo; 
        this.habilidadesRequeridas = proyecto.habilidadesRequeridas;
        
        // Mapeamos las colaboraciones a su propio DTO para evitar recursion
        this.colaboraciones = proyecto.colaboraciones?.map(c => ({
            id: c.id,
            fechaInscripcion: c.fechaInscripcion,
            personaId: c.personaId
        })) || [];
    }
}
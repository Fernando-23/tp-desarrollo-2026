export class ColaboradorDTO {
    constructor(colaborador) {
        this.id = colaborador.id;
        this.nombreFantasia = colaborador.nombreFantasia;
        this.nombre = colaborador.nombre;
        this.apellido = colaborador.apellido;
        this.pronombres = colaborador.pronombres;
        this.presentacion = colaborador.presentacion;
        this.cuentas = colaborador.cuentas; // Revisar: Cuentas tiene su propia estructura limpia 
        this.habilidades = colaborador.habilidades;

        this.colaboraciones = colaborador.colaboraciones?.map(c => ({
            id: c.id,
            proyectoId: c.proyecto?.id || c.proyecto,
            fechaInscripcion: c.fechaInscripcion
        })) || [];
    }
}
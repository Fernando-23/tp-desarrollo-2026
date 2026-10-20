export class LogroDTO {
    constructor({ id, descripcion, porcentajeConcrecion, fecha, proyectoId }) {
        this.id = id;
        this.descripcion = descripcion;
        this.porcentajeConcrecion = porcentajeConcrecion;
        this.fecha = fecha;
        this.proyectoId = proyectoId;
    }
}
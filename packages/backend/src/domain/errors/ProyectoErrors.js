export class ProyectoError extends Error{
    constructor(mensaje,statusCode) {
        super(mensaje);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.timestamp = new Date().toISOString();
    }
}

export class ProyectoNotFoundError extends ProyectoError{
    constructor(proyectoIdid) {
        super(`Proyecto con id ${proyectoIdid} no encontrado`,404);
    }
}

export class ProyectoCerradoError extends ProyectoError {
  constructor(proyectoId) {
    super(`No se puede anotar al colaborador: el proyecto con id ${proyectoId} se encuentra cerrado.`);
  }
}
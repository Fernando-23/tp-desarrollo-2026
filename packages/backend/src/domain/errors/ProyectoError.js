export class ProyectoErrorError extends Error{
    constructor(mensaje,statusCode) {
        super(mensaje);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.timestamp = new Date().toISOString();
    }
}


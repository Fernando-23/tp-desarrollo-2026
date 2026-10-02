export class HabilidadError extends Error{
    constructor(mensaje,statusCode) {
        super(mensaje);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.timestamp = new Date().toISOString();
    }
}

export class HabilidadNotFoundError extends HabilidadError{
    constructor(habilidadError){
        super(`Habilidad de codigo ${habilidadError} no encontrada`,404)
    }
}

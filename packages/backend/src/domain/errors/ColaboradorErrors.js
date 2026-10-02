export class ColaboradorError extends Error{
    constructor(mensaje,statusCode) {
        super(mensaje);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.timestamp = new Date().toISOString();
    }
}

export class ColaboradorNotFoundError extends ColaboradorError{
    constructor(colaboradorId){
        super(`Persona colaboradora con id ${colaboradorId} no encontrada`,404)
    }
}

export class CuentaNotFoundError extends ColaboradorError{
    constructor(nombreUsuario){
        super(`La cuenta con el usuario ${nombreUsuario} no fue encontrada`,404)
    }
}
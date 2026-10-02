export class ColectivoError extends Error{
    constructor(mensaje,statusCode) {
        super(mensaje);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.timestamp = new Date().toISOString();
    }
}

export class ColectivoNotFoundError extends ColectivoError {
    constructor(id) {
        super(`Colectivo con id ${id} no encontrado`,404);
    }
}

export class TipoColectivoNotFoundError extends ColectivoError {
    constructor(tipo) {
        super(`No se encontró el tipo de colectivo "${tipo}"`,404);
    }
}

export class UbicacionNotFoundError extends ColectivoError {
    constructor(nombre,ubicacion) {
        if (ubicacion === 'pais')
            super(`No se encontró el pais "${nombre}"`,404);
        else 
            super(`No se encontró la provincia "${nombre}"`,404);
    }
}


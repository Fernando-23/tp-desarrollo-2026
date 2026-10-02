import { ColectivoError } from "../domain/errors/ColectivoErrors.js";
import { HabilidadError } from "../domain/errors/HabilidadErrors.js";
import { ProyectoError } from "../domain/errors/ProyectoErrors.js";

export function errorHandler(error,req,res,next){
    
    if (error instanceof ColectivoError){
        return res.status(error.statusCode).json({
            message: error.message,
            timestamp: error.timestamp
        })
    }

    if (error instanceof ProyectoError){
        return res.status(error.statusCode).json({
            message: error.message,
            timestamp: error.timestamp
        })
    }

    if (error instanceof HabilidadError){
        return res.status(error.statusCode).json({
            message: error.message,
            timestamp: error.timestamp
        })
    }

    next()
}
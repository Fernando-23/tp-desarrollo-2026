import { ColectivoError } from "../domain/errors/ColectivoError.js";
import { ProyectoError } from "../domain/errors/ProyectoError.js";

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

}
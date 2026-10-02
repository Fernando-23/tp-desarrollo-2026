import {ColectivoSchema} from "../schemas/ColectivoSchema.js";
import { ColectivoMapper } from "../mappers/ColectivoMapper.js";
export class ColectivoController {
    
    constructor(colectivoService) {
        this.colectivoService = colectivoService;
    }

    async cargarColectivo(error,req, res,next) {
        const resultado = ColectivoSchema.safeParse(req.body);
        if (!resultado.success) {
            const errores = resultado.error.issues.map(issue => ({
            campo: issue.path.join('.'),
            mensaje: issue.message,
        }));
            return res.status(400).json({ errores });
        }

        try{
            const colectivo = await this.colectivoService.cargarColectivo(resultado.data)
            res.status(201).json(ColectivoMapper.toDto(colectivo))
        } catch(error){
            next(error)
            res.status(400).json({error: error.message})
        }
    }

    async obtenerColectivoPorId(req,res){
        try{
            const colectivo = await this.colectivoService.obtenerColectivoPorId(req.params.colectivoId)
            res.status(200).json(ColectivoMapper.toDto(colectivo))
        } catch(error){
            next(error)
            res.status(404).json({error: error.message})
        }
    }


}
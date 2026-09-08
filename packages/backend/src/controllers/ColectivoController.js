import {ColectivoSchema} from "../schemas/ColectivoSchema.js";

export class ColectivoController {
    
    constructor(colectivoService) {
        this.colectivoService = colectivoService;
    }

    async cargarColectivo(req, res) {
        const resultado = ColectivoSchema.safeParse(req.body);
        if (!resultado.success) {
            return res.status(400).json({ error: resultado.error.errors });
        }

        try{
            const colectivo = await this.colectivoService.cargarColectivo(resultado.data)
            res.status(201).json(colectivo)
        } catch(error){
            res.status(400).json({error: error.message})
        }
    }

    async obtenerColectivoPorId(req,res){
        try{
            const colectivo = await this.colectivoService.obtenerColectivoPorId(req.params.colectivoId)
            res.status(200).json(colectivo)
        } catch(error){
            res.status(404).json({error: error.message})
        }
    }


}
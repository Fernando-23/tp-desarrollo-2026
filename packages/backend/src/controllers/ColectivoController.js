import {ColectivoSchema} from "../schemas/ColectivoSchema.js";
import { ColectivoMapper } from "../mappers/ColectivoMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class ColectivoController {

    constructor(colectivoService) {
        this.colectivoService = colectivoService;
    }

    async cargarColectivo(req, res) {
        const resultado = ColectivoSchema.safeParse(req.body);
        if (!resultado.success) throw new ValidationError(resultado.error.issues);

        const colectivo = await this.colectivoService.cargarColectivo(resultado.data)
        res.status(201).json(ColectivoMapper.toDto(colectivo))
    }

    async obtenerColectivoPorId(req, res) {
        const colectivo = await this.colectivoService.obtenerColectivoPorId(req.params.colectivoId)
        res.status(200).json(ColectivoMapper.toDto(colectivo))
    }
}

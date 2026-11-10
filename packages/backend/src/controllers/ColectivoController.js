import { actualizarColectivoSchema, edicionColectivoParamsSchema } from "../schemas/ColectivoSchema.js";
import { ColectivoMapper } from "../mappers/ColectivoMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class ColectivoController {

    constructor(colectivoService) {
        this.colectivoService = colectivoService;
    }

    async actualizarColectivo(req, res) {
        const parametros = edicionColectivoParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);
        const datos = actualizarColectivoSchema.safeParse(req.body);
        if (!datos.success) throw new ValidationError(datos.error.issues);
        // La identidad viene del JWT verificado (middleware de autenticación), no de un header.
        const colectivo = await this.colectivoService.actualizarColectivo(
            parametros.data.colectivoId, datos.data, req.usuario.actorId
        );
        res.status(200).json(ColectivoMapper.toDto(colectivo));
    }

    async obtenerColectivoPorId(req, res) {
        const colectivo = await this.colectivoService.obtenerColectivoPorId(req.params.colectivoId)
        res.status(200).json(ColectivoMapper.toDto(colectivo))
    }
}

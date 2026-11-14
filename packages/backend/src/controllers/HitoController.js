import { actualizarHitosSchema, hitosParamsSchema } from "../schemas/HitoSchema.js";
import { ValidationError } from "../domain/errors/ValidationError.js";
import { ProyectoMapper } from "../mappers/ProyectoMapper.js";

export class HitoController {
    constructor(hitoService) { this.hitoService = hitoService; }

    actualizar = async (req, res) => {
        const params = hitosParamsSchema.safeParse(req.params);
        if (!params.success) throw new ValidationError(params.error.issues);
        const datos = actualizarHitosSchema.safeParse(req.body);
        if (!datos.success) throw new ValidationError(datos.error.issues);
        const proyecto = await this.hitoService.actualizar(params.data.proyectoId, datos.data, req.usuario.actorId);
        res.status(200).json(ProyectoMapper.toDetalleDto(proyecto));
    };
}

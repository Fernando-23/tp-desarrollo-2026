import {ColectivoSchema, actualizarColectivoSchema, edicionColectivoHeadersSchema, edicionColectivoParamsSchema} from "../schemas/ColectivoSchema.js";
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

    async actualizarColectivo(req, res) {
        const parametros = edicionColectivoParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);
        const headers = edicionColectivoHeadersSchema.safeParse(req.headers);
        if (!headers.success) throw new ValidationError(headers.error.issues);
        const datos = actualizarColectivoSchema.safeParse(req.body);
        if (!datos.success) throw new ValidationError(datos.error.issues);
        const colectivo = await this.colectivoService.actualizarColectivo(
            parametros.data.colectivoId, datos.data, headers.data["x-colectivo-id"]
        );
        res.status(200).json(ColectivoMapper.toDto(colectivo));
    }

    async obtenerColectivoPorId(req, res) {
        const colectivo = await this.colectivoService.obtenerColectivoPorId(req.params.colectivoId)
        res.status(200).json(ColectivoMapper.toDto(colectivo))
    }
}

import { medioDeContactoSchema, actualizarMedioDeContactoSchema } from "../schemas/MedioDeContactoSchema.js";
import { MedioDeContactoMapper } from "../mappers/MedioDeContactoMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class MedioDeContactoController {
    constructor(medioDeContactoService) {
        this.medioDeContactoService = medioDeContactoService;
    }

    listar = async (req, res) => {
        const medios = await this.medioDeContactoService.listar(req.params.id);
        res.status(200).json(MedioDeContactoMapper.toDtoList(medios));
    };

    obtenerPorId = async (req, res) => {
        const medio = await this.medioDeContactoService.obtenerPorId(req.params.id, req.params.medioId);
        res.status(200).json(MedioDeContactoMapper.toDto(medio));
    };

    crear = async (req, res) => {
        const validacion = medioDeContactoSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const medio = await this.medioDeContactoService.crear(req.params.id, validacion.data);
        res.location(`${req.baseUrl}/${medio.id}`).status(201).json(MedioDeContactoMapper.toDto(medio));
    };

    actualizar = async (req, res) => {
        const validacion = actualizarMedioDeContactoSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const medio = await this.medioDeContactoService.actualizar(req.params.id, req.params.medioId, validacion.data);
        res.status(200).json(MedioDeContactoMapper.toDto(medio));
    };

    eliminar = async (req, res) => {
        await this.medioDeContactoService.eliminar(req.params.id, req.params.medioId);
        res.status(204).end();
    };
}

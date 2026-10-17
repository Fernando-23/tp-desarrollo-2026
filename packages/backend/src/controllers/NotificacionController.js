import { crearNotificacionSchema, colectivoNotificacionParamsSchema, colaboradorNotificacionParamsSchema } from "../schemas/NotificacionSchema.js";
import { NotificacionMapper } from "../mappers/NotificacionMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class NotificacionController {
    constructor(notificacionService) {
        this.notificacionService = notificacionService;
    }

    listarEnviadas = async (req, res) => {
        const parametros = colectivoNotificacionParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const notificaciones = await this.notificacionService.obtenerEnviadasPorColectivo(parametros.data.colectivoId);
        res.status(200).json(NotificacionMapper.toDtoList(notificaciones));
    };

    listarRecibidas = async (req, res) => {
        const parametros = colaboradorNotificacionParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const notificaciones = await this.notificacionService.obtenerRecibidasPorPersona(parametros.data.id);
        res.status(200).json(NotificacionMapper.toDtoList(notificaciones));
    };

    enviar = async (req, res) => {
        const parametros = colectivoNotificacionParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const validacion = crearNotificacionSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const notificacion = await this.notificacionService.enviar(parametros.data.colectivoId, validacion.data);
        res.status(201).json(NotificacionMapper.toDto(notificacion));
    };
}

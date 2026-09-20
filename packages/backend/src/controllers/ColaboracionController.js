import { colaboracionRequestSchema } from "../schemas/ColaboracionSchema.js";
import { ColaboracionMapper } from "../mappers/ColaboracionMapper.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js";
import { ConflictError } from "../domain/errors/ConflictError.js";

export class ColaboracionController {
    constructor(colaboracionService) {
        this.colaboracionService = colaboracionService;
    }

    anotarAProyecto = async (req, res) => {
        const validacion = colaboracionRequestSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }

        try {
            const { personaId } = req.params;
            const { proyectoId } = validacion.data;
            const colaboracion = await this.colaboracionService.anotarAProyecto(personaId, proyectoId);
            
            res.status(201).json(ColaboracionMapper.toDto(colaboracion));
        } catch (error) {
            let statusCode = 400;
            if (error instanceof NotFoundError) {
            statusCode = 404;
        } else if (error instanceof ConflictError) {
            statusCode = 409;
        }
            res.status(statusCode).json({ error: error.message });
        }
    };

    obtenerColaboracionesPorPersona = async (req, res) => {
        try {
            const { personaId } = req.params;
            const colaboraciones = await this.colaboracionService.obtenerColaboracionesPorColaborador(personaId);
            res.status(200).json(ColaboracionMapper.toDtoList(colaboraciones));
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    };

    listarTodasLasColaboraciones = async (req, res) => {
        try {
            const colaboraciones = await this.colaboracionService.obtenerTodasLasColaboraciones();
            res.status(200).json(ColaboracionMapper.toDtoList(colaboraciones));
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    };
}
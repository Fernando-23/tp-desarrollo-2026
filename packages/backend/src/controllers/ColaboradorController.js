import { personaColaboradoraSchema, colaboracionRequestSchema } from "../schemas/ColaboradorSchema.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js";

export class ColaboradorController {
    constructor(colaboradorService, colaboracionService) {
        this.colaboradorService = colaboradorService;
        this.colaboracionService = colaboracionService;
    }

    // Colaborador
    crear = async (req, res) => {
        const validacion = personaColaboradoraSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }
        
        try {
            const colaborador = await this.colaboradorService.crearColaborador(validacion.data);
            res.status(201).json(colaborador);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    };

    obtenerPorId = async (req, res) => {
        try {
            const colaborador = await this.colaboradorService.obtenerColaboradorPorId(req.params.id);
            res.status(200).json(colaborador);
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    };

    listarTodos = async (req, res) => {
        try {
            const colaboradores = await this.colaboradorService.obtenerTodosLosColaboradores();
            res.status(200).json(colaboradores);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    };

    // Colaboraciones
    anotarAProyecto = async (req, res) => {
        const validacion = colaboracionRequestSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }

        try {
            const { personaId } = req.params;
            const { proyectoId } = validacion.data;
            const colaboracion = await this.colaboracionService.anotarAProyecto(personaId, proyectoId);
            res.status(201).json({
                id: colaboracion.id, 
                fechaInscripcion: colaboracion.fechaInscripcion,
                personaId: personaId,
                proyectoId: proyectoId
            });
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    };

    obtenerColaboraciones = async (req, res) => {
        try {
            const { personaId } = req.params;
            const colaboraciones = await this.colaboracionService.obtenerColaboracionesPorColaborador(personaId);
            res.status(200).json(colaboraciones);
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    };

    listarTodasLasColaboraciones = async (req, res) => {
        try {
            const colaboraciones = await this.colaboracionService.obtenerTodasLasColaboraciones();
            res.status(200).json(colaboraciones);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    };
    
}
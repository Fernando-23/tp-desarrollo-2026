import { personaColaboradoraSchema } from "../schemas/ColaboradorSchema.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js";
import { ColaboradorMapper } from "../mappers/ColaboradorMapper.js";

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
            res.status(201).json(ColaboradorMapper.toDto(colaborador));
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    };

    obtenerPorId = async (req, res) => {
        try {
            const colaborador = await this.colaboradorService.obtenerColaboradorPorId(req.params.id);
            res.status(200).json(ColaboradorMapper.toDto(colaborador));
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    };

    listarTodos = async (req, res) => {
        try {
            const colaboradores = await this.colaboradorService.obtenerTodosLosColaboradores();
            res.status(200).json(ColaboradorMapper.toDtoList(colaboradores));
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    };


}
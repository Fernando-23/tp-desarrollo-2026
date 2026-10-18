import { colaboracionRequestSchema } from "../schemas/ColaboracionSchema.js";
import { ColaboracionMapper } from "../mappers/ColaboracionMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class ColaboracionController {
    constructor(colaboracionService) {
        this.colaboracionService = colaboracionService;
    }

    anotarAProyecto = async (req, res) => {
        const validacion = colaboracionRequestSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const { personaId } = req.params;
        const { proyectoId, esAnonima } = validacion.data;
        const colaboracion = await this.colaboracionService.anotarAProyecto(personaId, proyectoId, { esAnonima });
            
        res.location(`/api/colaboraciones/${colaboracion.id}`);
        res.status(201).json(ColaboracionMapper.toDto(colaboracion));
        
    };

    obtenerColaboracionesPorPersona = async (req, res) => {
        const { personaId } = req.params;
        const colaboraciones = await this.colaboracionService.obtenerColaboracionesPorColaborador(personaId);
        res.status(200).json(ColaboracionMapper.toDtoList(colaboraciones));
    };

    obtenerPorId = async (req, res) => {
        const colaboracion = await this.colaboracionService.obtenerColaboracionPorId(req.params.id);
        res.status(200).json(ColaboracionMapper.toDto(colaboracion));
    };

    listarTodasLasColaboraciones = async (req, res) => {
        const colaboraciones = await this.colaboracionService.obtenerTodasLasColaboraciones();
        res.status(200).json(ColaboracionMapper.toDtoList(colaboraciones));
        
    };
}

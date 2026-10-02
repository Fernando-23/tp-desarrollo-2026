import { colaboracionRequestSchema } from "../schemas/ColaboracionSchema.js";
import { ColaboracionMapper } from "../mappers/ColaboracionMapper.js";

// Los errores de los services llegan solos al errorHandler (Express 5 propaga los rechazos de handlers async)
export class ColaboracionController {
    constructor(colaboracionService) {
        this.colaboracionService = colaboracionService;
    }

    anotarAProyecto = async (req, res) => {
        const validacion = colaboracionRequestSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }

        const { personaId } = req.params;
        const { proyectoId } = validacion.data;
        const colaboracion = await this.colaboracionService.anotarAProyecto(personaId, proyectoId);

        res.status(201).json(ColaboracionMapper.toDto(colaboracion));
    };

    obtenerColaboracionesPorPersona = async (req, res) => {
        const { personaId } = req.params;
        const colaboraciones = await this.colaboracionService.obtenerColaboracionesPorColaborador(personaId);
        res.status(200).json(ColaboracionMapper.toDtoList(colaboraciones));
    };

    listarTodasLasColaboraciones = async (req, res) => {
        const colaboraciones = await this.colaboracionService.obtenerTodasLasColaboraciones();
        res.status(200).json(ColaboracionMapper.toDtoList(colaboraciones));
    };
}

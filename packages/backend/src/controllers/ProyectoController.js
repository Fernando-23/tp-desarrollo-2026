import { proyectoSchema } from "../schemas/proyectoSchema.js";
import { ProyectoMapper } from "../mappers/ProyectoMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

// Los errores de los services llegan solos al errorHandler (Express 5 propaga los rechazos de handlers async)
export class ProyectoController {
    constructor(proyectoService) {
        this.proyectoService = proyectoService;
    }

    crear = async (req, res) => {
        const validacion = proyectoSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const proyecto = await this.proyectoService.crearProyecto(validacion.data);
        res.status(201).json(ProyectoMapper.toDto(proyecto));
    };

    cerrar = async (req, res) => {
        const proyecto = await this.proyectoService.cerrarProyecto(req.params.id);
        res.status(200).json(ProyectoMapper.toDto(proyecto));
    };

    obtenerTodos = async (req, res) => {
        const proyectos = await this.proyectoService.obtenerTodosLosProyectos();
        res.status(200).json(ProyectoMapper.toDtoList(proyectos));
    };

    obtenerPorId = async (req, res) => {
        const proyecto = await this.proyectoService.obtenerProyectoPorId(req.params.id);
        res.status(200).json(ProyectoMapper.toDto(proyecto));
    };
}

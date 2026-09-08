import { proyectoSchema } from "../schemas/proyectoSchema.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js"; // ajusta el path real
import { ProyectoMapper } from "../mappers/ProyectoMapper.js";

export class ProyectoController {
    constructor(proyectoService) {
        this.proyectoService = proyectoService;
    }

    crear = async (req, res) => {
        const validacion = proyectoSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }

        try {
            const proyecto = await this.proyectoService.crearProyecto(validacion.data);
            res.status(201).json(ProyectoMapper.toDto(proyecto));
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    };

    cerrar = async (req, res) => {
        try {
            const proyecto = await this.proyectoService.cerrarProyecto(req.params.id);
            res.status(200).json(ProyectoMapper.toDto(proyecto));
        } catch (error) {
            const status = error instanceof NotFoundError ? 404 : 400;
            res.status(status).json({ error: error.message });
        }
    };

    obtenerTodos = async (req, res) => {
        try {
            const proyectos = await this.proyectoService.obtenerTodosLosProyectos();
            res.status(200).json(ProyectoMapper.toDtoList(proyectos));
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    };

    obtenerPorId = async (req, res) => {
        try {
            const proyecto = await this.proyectoService.obtenerProyectoPorId(req.params.id);
            res.status(200).json(ProyectoMapper.toDto(proyecto));
        } catch (error) {
            const status = error instanceof NotFoundError ? 404 : 400;
            res.status(status).json({ error: error.message });
        }
    };
}
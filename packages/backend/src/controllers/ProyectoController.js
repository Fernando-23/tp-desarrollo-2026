import express from 'express';
import { z } from 'zod';
import { NotFoundError } from '../domain/errors/NotFoundError.js';

const proyectoSchema = z.object({
    titulo: z.string().min(3, "El título debe tener al menos 3 caracteres"),
    descripcion: z.string().min(10, "La descripción debe tener al menos 10 caracteres"),
    unidadCompromiso: z.enum(['HORAS_TOTALES', 'HORAS_SEMANALES', 'HORAS_MENSUALES']),
    cantidadHoras: z.number().int().positive("La cantidad de horas debe ser mayor a 0"),
    modalidadesColaboracion: z.array(
        z.enum(['GRATUITA', 'CON_INCENTIVO_ECONOMICO', 'CON_POSIBILIDAD_CONTRATACION'])
    ).min(1, "Debe indicarse al menos una modalidad de colaboración"),
    colectivo: z.any() 
}).strict();

export class ProyectoController {
    constructor(proyectoService) {
        this.proyectoService = proyectoService;
    }

    configurarRutas() {
        const router = express.Router();
        router.post('/', this.crear.bind(this));
        router.get('/', this.obtenerTodos.bind(this));       // GET /api/proyectos
        router.get('/:id', this.obtenerPorId.bind(this));   // GET /api/proyectos/:id
        router.put('/:id/cierre', this.cerrar.bind(this));  // PUT /api/proyectos/:id/cierre
        return router;
    }

    static crearController(proyectoService) {
        const controller = new ProyectoController(proyectoService);
        return controller.configurarRutas();
    }

    async crear(req, res) {
       
        const validacion = proyectoSchema.safeParse(req.body);
        
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }

        try {
            const proyecto = await this.proyectoService.crearProyecto(validacion.data);
            res.status(201).json(proyecto);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async cerrar(req, res) {
        try {
            const proyectoCerrado = await this.proyectoService.cerrarProyecto(req.params.id);
            res.status(200).json(proyectoCerrado);
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    }

    async obtenerTodos(req, res) {
        try {
            const proyectos = await this.proyectoService.obtenerTodosLosProyectos();
            res.status(200).json(proyectos);
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    async obtenerPorId(req, res) {
        try {
            const proyecto = await this.proyectoService.obtenerProyectoPorId(req.params.id);
            res.status(200).json(proyecto);
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    }
}
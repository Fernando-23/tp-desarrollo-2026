import express from 'express';
import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { registry } from '../config/swagger.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';

extendZodWithOpenApi(z);

const proyectoSchema = registry.register('Proyecto', z.object({
    titulo: z.string().min(3).openapi({ example: "Limpieza de la plaza central" }),
    descripcion: z.string().min(10).openapi({ example: "Jornada comunitaria de recolección." }),
    unidadCompromiso: z.enum(['HORAS_TOTALES', 'HORAS_SEMANALES', 'HORAS_MENSUALES']),
    cantidadHoras: z.number().int().positive().openapi({ example: 15 }),
    modalidadesColaboracion: z.array(
        z.enum(['GRATUITA', 'CON_INCENTIVO_ECONOMICO', 'CON_POSIBILIDAD_CONTRATACION'])
    ).min(1),
    colectivo: z.any() 
}).strict());

// Creacion de Proyecto
registry.registerPath({
    method: 'post',
    path: '/api/proyectos',
    summary: 'Crea un nuevo proyecto',
    request: { body: { content: { 'application/json': { schema: proyectoSchema } } } },
    responses: { 201: { description: 'Proyecto creado' } }
});

// Cerrar proyecto
registry.registerPath({
    method: 'patch',
    path: '/api/proyectos/{id}/cierre',
    summary: 'Cierra un proyecto manualmente',
    request: { params: z.object({ id: z.string() }) },
    responses: { 200: { description: 'Proyecto cerrado' } }
});

// Obtener todos los proyectos
registry.registerPath({
    method: 'get',
    path: '/api/proyectos',
    summary: 'Obtiene el listado de todos los proyectos',
    responses: { 
        200: { 
            description: 'Array con todos los proyectos',
            content: {
                'application/json': {
                    schema: z.array(proyectoSchema)
                }
            }
        } 
    }
});

// Obtener proyecto por ID
registry.registerPath({
    method: 'get',
    path: '/api/proyectos/{id}',
    summary: 'Busca un proyecto específico por su ID',
    request: { 
        params: z.object({ id: z.string() }) 
    },
    responses: { 
        200: { 
            description: 'Proyecto encontrado',
            content: {
                'application/json': {
                    schema: proyectoSchema
                }
            }
        },
        404: { description: 'Proyecto no encontrado' }
    }
});

export class ProyectoController {
    constructor(proyectoService) {
        this.proyectoService = proyectoService;
    }

    configurarRutas() {
        const router = express.Router();
        router.post('/', this.crear.bind(this));
        router.get('/', this.obtenerTodos.bind(this));       // GET /api/proyectos
        router.get('/:id', this.obtenerPorId.bind(this));   // GET /api/proyectos/:id
        router.patch('/:id/cierre', this.cerrar.bind(this));  // PUT /api/proyectos/:id/cierre
        return router;
    }

    static crearController(proyectoService) {
        const controller = new ProyectoController(proyectoService);
        return controller.configurarRutas();
    }

    async crear(req, res) {
        const validacion = proyectoSchema.safeParse(req.body);
        if (!validacion.success) return res.status(400).json({ errores: validacion.error.issues });
        
        try {
            const proyecto = await this.proyectoService.crearProyecto(validacion.data);
            res.status(201).json(proyecto);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async cerrar(req, res) {
        try {
            const proyecto = await this.proyectoService.cerrarProyecto(req.params.id);
            res.status(200).json(proyecto);
        } catch (error) {
            const status = error instanceof NotFoundError ? 404 : 400;
            res.status(status).json({ error: error.message });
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
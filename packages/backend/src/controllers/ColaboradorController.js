import express from 'express';
import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { registry } from '../config/swagger.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';

extendZodWithOpenApi(z);


const personaColaboradoraSchema = registry.register('PersonaColaboradora', z.object({
    nombreFantasia: z.string().optional().openapi({ example: "DevCoder" }),
    nombre: z.string().optional().openapi({ example: "Juan" }),
    apellido: z.string().optional().openapi({ example: "Pérez" }),
    pronombres: z.array(z.string()).optional().openapi({ example: ["él", "su"] }),
    presentacion: z.string().optional().openapi({ example: "Desarrollador backend junior con pasión por el open source." }),
    cuentas: z.array(z.any()).optional(),
    habilidades: z.array(z.any()).optional()
}).strict());

const colaboracionRequestSchema = registry.register('ColaboracionRequest', z.object({
    proyectoId: z.string().openapi({ example: "1710000000000" })
}).strict());

// Crear persona colaboradora
registry.registerPath({
    method: 'post',
    path: '/api/colaboradores',
    summary: 'Registra una nueva persona colaboradora',
    request: { body: { content: { 'application/json': { schema: personaColaboradoraSchema } } } },
    responses: { 
        201: { description: 'Persona colaboradora creada exitosamente' },
        400: { description: 'Datos de identificación faltantes o inválidos' }
    }
});

// Obtener persona colaboradora por ID
registry.registerPath({
    method: 'get',
    path: '/api/colaboradores/{id}',
    summary: 'Busca una persona colaboradora específica por su ID',
    request: { params: z.object({ id: z.string() }) },
    responses: { 
        200: { 
            description: 'Persona colaboradora encontrada',
            content: { 'application/json': { schema: personaColaboradoraSchema } }
        },
        404: { description: 'Persona colaboradora no encontrada' }
    }
});

// Anotar a un proyecto (Crear colaboración)
registry.registerPath({
    method: 'post',
    path: '/api/colaboradores/{personaId}/colaboraciones',
    summary: 'Anota a una persona colaboradora en un proyecto validando sus habilidades',
    request: { 
        params: z.object({ personaId: z.string() }),
        body: { content: { 'application/json': { schema: colaboracionRequestSchema } } } 
    },
    responses: { 
        201: { description: 'Colaboración registrada con éxito' },
        400: { description: 'Proyecto cerrado, sin habilidades requeridas o datos inválidos' },
        404: { description: 'Persona o proyecto no encontrado' }
    }
});

// Obtener colaboraciones de una persona
registry.registerPath({
    method: 'get',
    path: '/api/colaboradores/{personaId}/colaboraciones',
    summary: 'Obtiene el historial de colaboraciones de una persona',
    request: { params: z.object({ personaId: z.string() }) },
    responses: { 
        200: { description: 'Listado de colaboraciones del colaborador' },
        404: { description: 'Persona no encontrada' }
    }
});

export class ColaboradorController {
    constructor(colaboradorService) {
        this.colaboradorService = colaboradorService;
    }

    configurarRutas() {
        const router = express.Router();
        router.post('/', this.crear.bind(this));                                      // POST /api/colaboradores
        router.get('/:id', this.obtenerPorId.bind(this));                             // GET /api/colaboradores/:id
        router.post('/:personaId/colaboraciones', this.anotarAProyecto.bind(this));   // POST /api/colaboradores/:personaId/colaboraciones
        router.get('/:personaId/colaboraciones', this.obtenerColaboraciones.bind(this));// GET /api/colaboradores/:personaId/colaboraciones
        return router;
    }

    static crearController(colaboradorService) {
        const controller = new ColaboradorController(colaboradorService);
        return controller.configurarRutas();
    }

    async crear(req, res) {
        const validacion = personaColaboradoraSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }
        
        try {
            const persona = await this.colaboradorService.crearPersona(validacion.data);
            res.status(201).json(persona);
        } catch (error) {
            res.status(400).json({ error: error.message });
        }
    }

    async obtenerPorId(req, res) {
        try {
            const persona = await this.colaboradorService.obtenerPersonaPorId(req.params.id);
            res.status(200).json(persona);
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    }

    async anotarAProyecto(req, res) {
        const validacion = colaboracionRequestSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }

        try {
            const { personaId } = req.params;
            const { proyectoId } = validacion.data;
            const colaboracion = await this.colaboradorService.anotarAProyecto(personaId, proyectoId);
            res.status(201).json(colaboracion);
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    }

    async obtenerColaboraciones(req, res) {
        try {
            const { personaId } = req.params;
            const colaboraciones = await this.colaboradorService.obtenerColaboracionesPorPersona(personaId);
            res.status(200).json(colaboraciones);
        } catch (error) {
            const statusCode = error instanceof NotFoundError ? 404 : 400;
            res.status(statusCode).json({ error: error.message });
        }
    }
}
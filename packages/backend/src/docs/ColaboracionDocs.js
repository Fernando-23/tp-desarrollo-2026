import { z } from 'zod';
import { registry } from '../config/swagger.js';
import { colaboracionRequestSchema, colaboracionResponseSchema } from '../schemas/ColaboracionSchema.js';

const colaboracionRequestSchemaDoc = registry.register('ColaboracionRequest', colaboracionRequestSchema);
const colaboracionResponseDoc = registry.register('Colaboracion', colaboracionResponseSchema);

// Colaboracion

registry.registerPath({
    method: 'post',
    path: '/api/colaboraciones/colaborador/{personaId}',
    summary: 'Anota a una persona colaboradora en un proyecto validando sus habilidades',
    request: { 
        params: z.object({ personaId: z.string() }),
        body: { content: { 'application/json': { schema: colaboracionRequestSchemaDoc } } } 
    },
    responses: { 
        201: { description: 'Colaboración registrada con éxito' },
        400: { description: 'Datos de la petición inválidos' },
        404: { description: 'Persona o proyecto no encontrado' },
        409: { description: 'Conflicto: El proyecto está cerrado o el colaborador no cumple con las habilidades requeridas' }
    }
});

registry.registerPath({
    method: 'get',
    path: '/api/colaboraciones/colaborador/{personaId}',
    summary: 'Obtiene el historial de colaboraciones de una persona',
    request: { params: z.object({ personaId: z.string() }) },
    responses: { 
        200: { description: 'Listado de colaboraciones del colaborador' },
        404: { description: 'Persona no encontrada' }
    }
});

registry.registerPath({
    method: 'get',
    path: '/api/colaboraciones',
    summary: 'Obtiene el listado global de todas las colaboraciones del sistema',
    responses: { 
        200: { 
            description: 'Lista global de colaboraciones devuelta con éxito',
            content: { 'application/json': { schema: z.array(z.any()) } } 
        }
    }
});

registry.registerPath({
    method: 'get',
    path: '/api/colaboraciones/{id}',
    summary: 'Obtiene una colaboración puntual (si es anónima, personaId es null)',
    request: { params: z.object({ id: z.string() }) },
    responses: {
        200: { description: 'Colaboración encontrada',
               content: { 'application/json': { schema: colaboracionResponseDoc } } },
        404: { description: 'Colaboración no encontrada' },
    },
});
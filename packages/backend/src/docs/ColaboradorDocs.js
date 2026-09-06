import { z } from 'zod';
import { registry } from '../config/swagger.js';
import { personaColaboradoraSchema, colaboracionRequestSchema } from '../schemas/ColaboradorSchema.js';

const personaColaboradoraSchemaDoc = registry.register('PersonaColaboradora', personaColaboradoraSchema);
const colaboracionRequestSchemaDoc = registry.register('ColaboracionRequest', colaboracionRequestSchema);

registry.registerPath({
    method: 'post',
    path: '/api/colaboradores',
    summary: 'Registra una nueva persona colaboradora',
    request: { body: { content: { 'application/json': { schema: personaColaboradoraSchemaDoc } } } },
    responses: { 
        201: { description: 'Persona colaboradora creada exitosamente' },
        400: { description: 'Datos de identificación faltantes o inválidos' }
    }
});

registry.registerPath({
    method: 'get',
    path: '/api/colaboradores/{id}',
    summary: 'Busca una persona colaboradora específica por su ID',
    request: { params: z.object({ id: z.string() }) },
    responses: { 
        200: { 
            description: 'Persona colaboradora encontrada',
            content: { 'application/json': { schema: personaColaboradoraSchemaDoc } }
        },
        404: { description: 'Persona colaboradora no encontrada' }
    }
});

registry.registerPath({
    method: 'post',
    path: '/api/colaboradores/{personaId}/colaboraciones',
    summary: 'Anota a una persona colaboradora en un proyecto validando sus habilidades',
    request: { 
        params: z.object({ personaId: z.string() }),
        body: { content: { 'application/json': { schema: colaboracionRequestSchemaDoc } } } 
    },
    responses: { 
        201: { description: 'Colaboración registrada con éxito' },
        400: { description: 'Proyecto cerrado, sin habilidades requeridas o datos inválidos' },
        404: { description: 'Persona o proyecto no encontrado' }
    }
});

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
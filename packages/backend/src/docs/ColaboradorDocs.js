import { z } from 'zod';
import { registry } from '../config/swagger.js';
import { personaColaboradoraSchema, colaboracionRequestSchema } from '../schemas/ColaboradorSchema.js';

const personaColaboradoraSchemaDoc = registry.register('PersonaColaboradora', personaColaboradoraSchema);
const colaboracionRequestSchemaDoc = registry.register('ColaboracionRequest', colaboracionRequestSchema);

// Colaborador 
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

// Obtener todos los colaboradores
registry.registerPath({
    method: 'get',
    path: '/api/colaboradores',
    summary: 'Obtiene la lista de todos los colaboradores registrados',
    responses: { 
        200: { 
            description: 'Lista de colaboradores devuelta con éxito',
            content: { 'application/json': { schema: z.array(personaColaboradoraSchemaDoc) } }
        }
    }
});

// Colaboracion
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

// Obtener todas las colaboraciones
registry.registerPath({
    method: 'get',
    path: '/api/colaboradores/colaboraciones/todas',
    summary: 'Obtiene el listado global de todas las colaboraciones del sistema',
    responses: { 
        200: { 
            description: 'Lista global de colaboraciones devuelta con éxito',
            content: { 'application/json': { schema: z.array(z.any()) } } 
        }
    }
});
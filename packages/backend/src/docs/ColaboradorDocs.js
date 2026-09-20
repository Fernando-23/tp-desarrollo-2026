import { z } from 'zod';
import { registry } from '../config/swagger.js';
import { cuentaSchema } from '../schemas/CuentaSchema.js';
import { personaColaboradoraSchema, actualizarColaboradorSchema } from '../schemas/ColaboradorSchema.js';
import { colaboracionRequestSchema } from '../schemas/ColaboracionSchema.js';

const cuentaSchemaDoc = registry.register('Cuenta', cuentaSchema);
const personaColaboradoraSchemaDoc = registry.register('PersonaColaboradora', personaColaboradoraSchema);
const actualizarColaboradorSchemaDoc = registry.register('ActualizarColaborador', actualizarColaboradorSchema);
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

registry.registerPath({
    method: 'patch',
    path: '/api/colaboradores/{id}',
    summary: 'Actualiza parcialmente los datos de una persona colaboradora',
    request: { 
        params: z.object({ id: z.string() }),
        body: { content: { 'application/json': { schema: actualizarColaboradorSchemaDoc } } } 
    },
    responses: { 
        200: { description: 'Colaborador actualizado con éxito' },
        400: { description: 'Datos inválidos' },
        404: { description: 'Persona colaboradora no encontrada' }
    }
});


registry.registerPath({
    method: 'post',
    path: '/api/colaboradores/{id}/cuentas',
    summary: 'Agrega una nueva cuenta (GitHub, Gitlab) a un colaborador',
    request: { 
        params: z.object({ id: z.string() }),
        body: { content: { 'application/json': { schema: cuentaSchemaDoc } } } 
    },
    responses: { 
        200: { description: 'Cuenta agregada con éxito' },
        400: { description: 'Tipo de cuenta inválido o datos faltantes' },
        404: { description: 'Persona colaboradora no encontrada' }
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
    method: 'delete',
    path: '/api/colaboradores/{id}/cuentas/{tipo}/{nombreUsuario}',
    summary: 'Elimina una cuenta específica de un colaborador',
    request: { 
        params: z.object({ 
            id: z.string(), 
            tipo: z.string(), 
            nombreUsuario: z.string() 
        }) 
    },
    responses: { 
        200: { description: 'Cuenta eliminada con éxito' },
        404: { description: 'Persona colaboradora o cuenta no encontrada' }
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
        400: { description: 'Datos de la petición inválidos' },
        404: { description: 'Persona o proyecto no encontrado' },
        409: { description: 'Conflicto: El proyecto está cerrado o el colaborador no cumple con las habilidades requeridas' }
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
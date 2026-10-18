import { z } from 'zod';
import { registry } from '../config/swagger.js';
import { cuentaSchema } from '../schemas/CuentaSchema.js';
import { personaColaboradoraSchema, actualizarColaboradorSchema, mensajeriaInternaSchema } from '../schemas/ColaboradorSchema.js';

const cuentaSchemaDoc = registry.register('Cuenta', cuentaSchema);
const personaColaboradoraSchemaDoc = registry.register('PersonaColaboradora', personaColaboradoraSchema);
const actualizarColaboradorSchemaDoc = registry.register('ActualizarColaborador', actualizarColaboradorSchema);
const mensajeriaInternaSchemaDoc = registry.register('MensajeriaInterna', mensajeriaInternaSchema);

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
    method: 'patch',
    path: '/api/colaboradores/{id}/mensajeria-interna',
    summary: 'Activa o desactiva la recepción de mensajes internos según habilidades',
    request: {
        params: z.object({ id: z.string() }),
        body: { content: { 'application/json': { schema: mensajeriaInternaSchemaDoc } } }
    },
    responses: {
        200: { description: 'Preferencia actualizada' },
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


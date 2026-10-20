import { z } from 'zod';
import { registry } from '../config/swagger.js';
import { cuentaSchema } from '../schemas/CuentaSchema.js';
import { personaColaboradoraSchema, actualizarColaboradorSchema } from '../schemas/ColaboradorSchema.js';

const cuentaSchemaDoc = registry.register('Cuenta', cuentaSchema);
const personaColaboradoraSchemaDoc = registry.register('PersonaColaboradora', personaColaboradoraSchema);
const actualizarColaboradorSchemaDoc = registry.register('ActualizarColaborador', actualizarColaboradorSchema);
const personaPublicaSchemaDoc = registry.register('PersonaColaboradoraPublica', personaColaboradoraSchema.omit({ mediosDeContacto: true }));

// Colaborador 
registry.registerPath({
    method: 'post',
    path: '/api/colaboradores',
    summary: 'Registra una nueva persona colaboradora',
    request: { body: { content: { 'application/json': { schema: personaColaboradoraSchemaDoc } } } },
    responses: { 
        201: { description: 'Persona colaboradora creada exitosamente' },
        400: { description: 'Datos de identificación o contacto inválidos' },
        409: { description: 'Medio de contacto duplicado' }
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
            content: { 'application/json': { schema: personaPublicaSchemaDoc } }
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
            content: { 'application/json': { schema: z.array(personaPublicaSchemaDoc) } }
        }
    }
});

registry.registerPath({
    method: 'patch',
    path: '/api/colaboradores/{id}',
    summary: 'Actualiza datos personales y/o aceptación de mensajería interna',
    description: 'Los campos omitidos se conservan. Se pueden modificar datos personales y aceptación juntos o por separado. Una solicitud inválida no deja cambios parciales. Los medios de contacto se gestionan mediante sus propias rutas.',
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


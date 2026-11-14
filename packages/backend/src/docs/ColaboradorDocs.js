import { z } from 'zod';
import { registry } from '../config/swagger.js';
import { cuentaSchema } from '../schemas/CuentaSchema.js';
import { personaColaboradoraSchema, actualizarColaboradorSchema, colaboradorResponseSchema } from '../schemas/ColaboradorSchema.js';
import { busquedaColaboradorInputSchema } from '../schemas/BusquedaColaboradorSchema.js';

const cuentaSchemaDoc = registry.register('Cuenta', cuentaSchema);
// Se usa dentro del body de POST /api/auth/registro.
registry.register('PersonaColaboradora', personaColaboradoraSchema);
const actualizarColaboradorSchemaDoc = registry.register('ActualizarColaborador', actualizarColaboradorSchema);
const personaPublicaSchemaDoc = registry.register('PersonaColaboradoraPublica', colaboradorResponseSchema);

// Colaborador (el alta se hace en POST /api/auth/registro)
registry.registerPath({
    tags: ["Colaboradores"],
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
    tags: ["Colaboradores"],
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
    tags: ["Colaboradores"],
    method: 'get',
    path: '/api/colaboradores/buscador',
    summary: 'Busca personas por texto y habilidad',
    description: 'Consulta pública. q es opcional y busca coincidencias parciales literales, sin distinguir mayúsculas, en nombre de fantasía, nombre, apellido, nombre completo, presentación y nombres de usuario de las cuentas. h es opcional y compara el código completo de una habilidad sin distinguir mayúsculas. Ambos filtros se combinan; omitidos o vacíos devuelven el directorio completo. Los espacios de los extremos se recortan. No exige aceptación de mensajería ni postulación; responde el mismo resumen público, sin medios de contacto. No sustituye la búsqueda de compatibles, que exige todas las habilidades requeridas del perfil y sesión del colectivo propietario.',
    request: { query: busquedaColaboradorInputSchema },
    responses: {
        200: { description: 'Personas que coinciden con ambos filtros, o una lista vacía', content: { 'application/json': { schema: z.array(personaPublicaSchemaDoc) } } },
        400: { description: 'Filtros de tipo inválido, repetidos o parámetros desconocidos' },
    },
});

registry.registerPath({
    tags: ["Colaboradores"],
    method: 'patch',
    path: '/api/colaboradores/{id}',
    summary: 'Actualiza datos personales, habilidades y/o aceptación de mensajería interna',
    description: 'Solo puede editar la persona colaboradora autenticada cuyo actorId coincide con id. Los campos omitidos se conservan. habilidades recibe códigos del catálogo y reemplaza la selección completa; [] elimina todas, los códigos repetidos se guardan una sola vez y un código inexistente produce 404. Se pueden modificar datos personales, habilidades y aceptación juntos o por separado. Una solicitud inválida no deja cambios parciales ni cambia los estados de postulaciones existentes. Los medios de contacto y las cuentas se gestionan mediante sus propias rutas.',
    request: { 
        params: z.object({ id: z.string() }),
        body: { content: { 'application/json': { schema: actualizarColaboradorSchemaDoc } } } 
    },
    responses: { 
        200: { description: 'Colaborador actualizado con éxito' },
        400: { description: 'Datos inválidos' },
        401: { description: 'Sesión ausente o inválida' },
        403: { description: 'Rol o persona no autorizada' },
        404: { description: 'Persona colaboradora o habilidad no encontrada' }
    }
});

registry.registerPath({
    tags: ["Colaboradores"],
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
    tags: ["Colaboradores"],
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


import { z } from "zod";
import { registry } from "../config/swagger.js";
import { proyectoSchema } from "../schemas/ProyectoSchema.js";
import { perfilSchema } from "../schemas/PerfilSchema.js";
import { busquedaProyectoSchema } from "../schemas/BusquedaProyectoSchema.js";
import { postulacionAceptadaResponseSchema } from "../schemas/PostulacionSchema.js";
const proyectoSchemaDoc = registry.register("Proyecto", proyectoSchema);
const fechaDoc = z.iso.datetime();
const proyectoRespuestaDoc = registry.register("ProyectoRespuesta", z.object({
    id: z.string(),
    titulo: z.string(),
    descripcion: z.string(),
    estado: z.enum(["PUBLICADO", "CERRADO"]),
    fechaAlta: fechaDoc,
    fechaLimite: fechaDoc,
    fechaCierre: fechaDoc.nullable(),
    busquedaAbierta: z.boolean().openapi({ description: "Configuración de apertura. La búsqueda efectiva requiere además proyecto no cerrado y fecha de vencimiento no alcanzada." }),
    busquedaAbiertaHasta: fechaDoc.nullable().openapi({ description: "Vencimiento de búsqueda; null indica sin vencimiento." }),
    enlaceSistemaEnFuncionamiento: z.url(),
    enlaceCodigoFuente: z.url(),
    colectivo: z.string(),
    colectivoId: z.string().openapi({ description: "Identificador del colectivo propietario del proyecto." }),
    perfiles: z.array(perfilSchema.required({ limiteColaboraciones: true }).extend({
        id: z.string(),
        postulacionesAceptadas: z.array(postulacionAceptadaResponseSchema).openapi({ description: "Participaciones del perfil; las anónimas ocultan personaId. No incluye pendientes ni rechazadas." }),
    })),
}));

registry.registerPath({
    method: "post",
    path: "/api/proyectos",
    summary: "Crea un nuevo proyecto",
    request: { body: { content: { "application/json": { schema: proyectoSchemaDoc } } } },
    responses: { 201: {
        description: "Proyecto creado. Si se omiten los campos nuevos, búsqueda abierta sin vencimiento y perfiles sin límite.",
        content: { "application/json": { schema: proyectoRespuestaDoc } },
    } },
});

registry.registerPath({
    method: "patch",
    path: "/api/proyectos/{id}/cierre",
    summary: "Cierra un proyecto manualmente",
    request: { params: z.object({ id: z.string() }) },
    responses: { 200: {
        description: "Proyecto cerrado; su búsqueda efectiva queda cerrada aunque busquedaAbierta conserve su configuración.",
        content: { "application/json": { schema: proyectoRespuestaDoc } },
    } },
});

registry.registerPath({
    method: "get",
    path: "/api/proyectos",
    summary: "Obtiene el listado de todos los proyectos",
    responses: {
        200: {
            description: "Array con todos los proyectos",
            content: { "application/json": { schema: z.array(proyectoRespuestaDoc) } },
        },
    },
});

registry.registerPath({
    method: "get",
    path: "/api/proyectos/{id}",
    summary: "Busca un proyecto específico por su ID",
    request: { params: z.object({ id: z.string() }) },
    responses: {
        200: {
            description: "Proyecto encontrado",
            content: { "application/json": { schema: proyectoRespuestaDoc } },
        },
        404: { description: "Proyecto no encontrado" },
    },
});

registry.registerPath({
    method: "get",
    path: "/api/proyectos/compatibles",
    summary: "Busca proyectos abiertos con algún perfil compatible con las habilidades de un colaborador",
    request: { query: busquedaProyectoSchema },
    responses: {
        200: {
            description: "Proyectos compatibles",
            content: { "application/json": { schema: z.array(proyectoRespuestaDoc) } },
        },
        400: { description: "Falta el colaboradorId o es inválido" },
        404: { description: "Colaborador no encontrado" },
    },
});

registry.registerPath({
    method: "get",
    path: "/api/proyectos/{id}/perfiles/{perfilId}/colaboradores-compatibles",
    summary: "Busca colaboradores que cumplan todas las habilidades requeridas de un perfil",
    request: { params: z.object({ id: z.string(), perfilId: z.string() }) },
    responses: {
        200: { description: "Colaboradores compatibles con el perfil" },
        404: { description: "Proyecto o perfil no encontrado" },
    },
});

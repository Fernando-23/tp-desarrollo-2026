import { z } from "zod";
import { registry } from "../config/swagger.js";
import { proyectoSchema, actualizarProyectoSchema, edicionProyectoHeadersSchema } from "../schemas/ProyectoSchema.js";
import { perfilSchema } from "../schemas/PerfilSchema.js";
import { busquedaProyectoSchema } from "../schemas/BusquedaProyectoSchema.js";
import { postulacionAceptadaResponseSchema } from "../schemas/PostulacionSchema.js";
const proyectoSchemaDoc = registry.register("Proyecto", proyectoSchema);
const proyectoActualizacionDoc = registry.register("ProyectoActualizacion", actualizarProyectoSchema);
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

const hitoRespuestaDoc = registry.register("HitoRespuesta", z.object({
    id: z.string(),
    fecha: fechaDoc,
    descripcion: z.string(),
    porcentajeConcrecion: z.number().int().min(0).max(100).openapi({ description: "Porcentaje acumulado del proyecto registrado en esta fecha. No se suma con otros hitos." }),
}));
const proyectoDetalleRespuestaDoc = registry.register("ProyectoDetalleRespuesta", proyectoRespuestaDoc.extend({
    hitos: z.array(hitoRespuestaDoc).openapi({ description: "Historial ordenado por fecha ascendente; a igual fecha se conserva el orden de incorporación." }),
    porcentajeAvance: z.number().int().min(0).max(100).nullable().openapi({ description: "Porcentaje del hito más reciente por fecha; a igual fecha prevalece el último incorporado. Puede disminuir. Null si no hay hitos, incluido un proyecto cerrado." }),
}));

registry.registerPath({
    method: "patch",
    path: "/api/proyectos/{id}",
    summary: "Actualiza título, descripción y enlaces de un proyecto",
    description: "Actualización parcial. x-colectivo-id identifica el colectivo indicado para pruebas; se comprueba pertenencia, pero el header NO autentica al solicitante. Debe reemplazarse por identidad verificada al integrar AUTH.",
    request: {
        params: z.object({ id: z.string() }),
        headers: edicionProyectoHeadersSchema,
        body: { content: { "application/json": { schema: proyectoActualizacionDoc } } },
    },
    responses: {
        200: { description: "Datos actualizados; se conservan identidad, fechas, búsqueda, perfiles e hitos.", content: { "application/json": { schema: proyectoDetalleRespuestaDoc } } },
        400: { description: "Body vacío, campos no editables, datos inválidos o contexto de colectivo inválido/ausente." },
        403: { description: "El proyecto no pertenece al colectivo indicado." },
        404: { description: "Proyecto no encontrado." },
    },
});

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
            content: { "application/json": { schema: proyectoDetalleRespuestaDoc } },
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

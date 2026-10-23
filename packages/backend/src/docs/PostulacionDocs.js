import { z } from "zod";
import { registry } from "../config/swagger.js";
import { colectivoPostulacionParamsSchema, revisionPostulacionParamsSchema, personaPostulacionParamsSchema, crearPostulacionSchema, postulacionResponseSchema, postulacionAceptadaResponseSchema } from "../schemas/PostulacionSchema.js";

const respuestaSchemaDoc = registry.register("Postulacion", postulacionResponseSchema);
const crearSchemaDoc = registry.register("CrearPostulacion", crearPostulacionSchema);

registry.registerPath({
    method: "get",
    path: "/api/colaboradores/{personaId}/postulaciones",
    summary: "Consulta las participaciones aceptadas y públicas de una persona",
    description: "Devuelve las postulaciones ACEPTADAS no anónimas de la persona. Reemplaza la consulta de participaciones del circuito anterior. Omite anónimas porque la URL ya identifica a la persona. No incluye pendientes ni rechazadas ni datos personales/contactos; no es una bandeja privada de solicitudes.",
    request: { params: personaPostulacionParamsSchema },
    responses: {
        200: {
            description: "Participaciones aceptadas públicas, o una lista vacía",
            content: { "application/json": { schema: z.array(postulacionAceptadaResponseSchema) } },
        },
        400: { description: "Identificador de persona inválido" },
        404: { description: "Persona colaboradora no encontrada" },
    },
});

registry.registerPath({
    method: "post",
    path: "/api/colaboradores/{personaId}/postulaciones",
    summary: "Postula una persona colaboradora a un perfil de un proyecto",
    description: "Requiere una persona, un proyecto y un perfil del proyecto existentes. La búsqueda debe estar habilitada, el proyecto no debe estar cerrado y busquedaAbiertaHasta no debe haber vencido. No exige coincidencia de habilidades ni cupo disponible; el límite se controla al aceptar. Guarda una postulación PENDIENTE con fecha de creación y sin revisión. esAnonima es opcional y vale false por defecto. Devuelve un resumen sin datos personales ni contactos; personaId es null si es anónima.",
    request: {
        params: personaPostulacionParamsSchema,
        body: { required: true, content: { "application/json": { schema: crearSchemaDoc } } },
    },
    responses: {
        201: {
            description: "Postulación creada y pendiente de revisión por el colectivo",
            content: { "application/json": { schema: respuestaSchemaDoc } },
        },
        400: { description: "Parámetros o body inválidos" },
        404: { description: "Persona colaboradora, proyecto o perfil del proyecto no encontrado" },
        409: { description: "Búsqueda deshabilitada o vencida, o proyecto cerrado" },
    },
});

registry.registerPath({
    method: "get",
    path: "/api/colectivos/{colectivoId}/postulaciones",
    summary: "Lista las postulaciones recibidas por un colectivo",
    description: "Incluye las postulaciones de todos los perfiles de sus proyectos, con sus estados actuales. Devuelve una lista vacía si no hay postulaciones. Las respuestas contienen IDs, estado y fechas; omiten datos personales y contactos. En postulaciones anónimas personaId es null.",
    request: { params: colectivoPostulacionParamsSchema },
    responses: {
        200: {
            description: "Listado de postulaciones, posiblemente vacío",
            content: { "application/json": { schema: z.array(respuestaSchemaDoc) } },
        },
        400: { description: "Identificador de colectivo inválido" },
        404: { description: "Colectivo no encontrado" },
    },
});

registry.registerPath({
    method: "patch",
    path: "/api/colectivos/{colectivoId}/postulaciones/{id}/aceptacion",
    summary: "Acepta manualmente una postulación pendiente",
    description: "No requiere body. La postulación debe pertenecer a un proyecto del colectivo y su perfil debe tener cupo disponible. Guarda el estado ACEPTADA y la fecha de revisión. Devuelve el resumen de la postulación sin datos personales ni contactos; personaId es null si es anónima.",
    request: { params: revisionPostulacionParamsSchema },
    responses: {
        200: {
            description: "Postulación aceptada",
            content: { "application/json": { schema: respuestaSchemaDoc } },
        },
        400: { description: "Identificadores inválidos" },
        404: { description: "Colectivo o postulación no encontrado" },
        409: { description: "Postulación de otro colectivo, ya revisada o perfil sin cupo disponible" },
    },
});

registry.registerPath({
    method: "patch",
    path: "/api/colectivos/{colectivoId}/postulaciones/{id}/rechazo",
    summary: "Rechaza manualmente una postulación pendiente",
    description: "No requiere body. La postulación debe pertenecer a un proyecto del colectivo. Guarda el estado RECHAZADA y la fecha de revisión. Puede rechazarse aunque el cupo esté completo. Devuelve el resumen de la postulación sin datos personales ni contactos; personaId es null si es anónima.",
    request: { params: revisionPostulacionParamsSchema },
    responses: {
        200: {
            description: "Postulación rechazada",
            content: { "application/json": { schema: respuestaSchemaDoc } },
        },
        400: { description: "Identificadores inválidos" },
        404: { description: "Colectivo o postulación no encontrado" },
        409: { description: "Postulación de otro colectivo o ya revisada" },
    },
});

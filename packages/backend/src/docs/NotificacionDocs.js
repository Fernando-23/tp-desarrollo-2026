import { z } from "zod";
import { registry } from "../config/swagger.js";
import { crearNotificacionSchema, colectivoNotificacionParamsSchema, colaboradorNotificacionParamsSchema, notificacionResponseSchema } from "../schemas/NotificacionSchema.js";

const crearSchemaDoc = registry.register("CrearNotificacion", crearNotificacionSchema);
const respuestaSchemaDoc = registry.register("Notificacion", notificacionResponseSchema);

registry.registerPath({
    tags: ["Notificaciones"],
    method: "get",
    path: "/api/colaboradores/{id}/notificaciones",
    summary: "Consulta las notificaciones recibidas por una persona colaboradora",
    description: "Devuelve únicamente los mensajes destinados a la persona indicada, de cualquier colectivo y del más reciente al más antiguo. Responde una lista vacía si no recibió mensajes. Revocar la aceptación o cerrar un proyecto no oculta mensajes anteriores. Consulta las notificaciones persistidas en MongoDB sin exponer destinos de contacto ni requerir que siga existiendo el perfil.",
    request: { params: colaboradorNotificacionParamsSchema },
    responses: {
        200: {
            description: "Listado de notificaciones recibidas, posiblemente vacío",
            content: { "application/json": { schema: z.array(respuestaSchemaDoc) } },
        },
        400: { description: "Identificador de persona inválido" },
        404: { description: "Persona colaboradora no encontrada" },
    },
});

registry.registerPath({
    tags: ["Notificaciones"],
    method: "get",
    path: "/api/colectivos/{colectivoId}/notificaciones",
    summary: "Consulta las notificaciones enviadas por un colectivo",
    description: "Devuelve únicamente los mensajes del colectivo indicado, ordenados del más reciente al más antiguo. Un colectivo existente sin envíos recibe una lista vacía. Consulta las notificaciones persistidas en MongoDB, sin exponer destinos de contacto ni requerir que siga existiendo el perfil.",
    request: { params: colectivoNotificacionParamsSchema },
    responses: {
        200: {
            description: "Listado de notificaciones enviadas, posiblemente vacío",
            content: { "application/json": { schema: z.array(respuestaSchemaDoc) } },
        },
        400: { description: "Identificador de colectivo inválido" },
        404: { description: "Colectivo no encontrado" },
    },
});

registry.registerPath({
    tags: ["Notificaciones"],
    method: "post",
    path: "/api/colectivos/{colectivoId}/notificaciones",
    summary: "Envía una notificación interna a una persona colaboradora",
    description: "Requiere búsqueda abierta del proyecto del colectivo: busquedaAbierta true, proyecto no cerrado y busquedaAbiertaHasta no vencida (o null). También exige perfil del proyecto, al menos una habilidad requerida del perfil (coincidencia TOTAL o PARCIAL) y aceptación vigente de mensajería interna. No crea postulaciones ni ocupa cupo. Persiste primero el interno en MongoDB y espera los envíos externos de los canales habilitados y configurados: EMAIL y SMS replican el contenido; WHATSAPP envía solamente la plantilla de prueba configurada, sin el texto libre del interno. Guarda copias históricas de los medios aceptados. No necesita contactos externos; los fallos externos conservan el interno y no impiden intentar otros destinos. El 201 confirma creación interna, no entrega externa. ID y fecha los asigna el servidor.",
    request: {
        params: colectivoNotificacionParamsSchema,
        body: { content: { "application/json": { schema: crearSchemaDoc } } },
    },
    responses: {
        201: {
            description: "Notificación creada y agregada a recibidas de la persona y enviadas del colectivo",
            content: { "application/json": { schema: respuestaSchemaDoc } },
        },
        400: { description: "Parámetros, identificadores o contenido inválidos" },
        404: { description: "Colectivo, persona, proyecto o perfil del proyecto no encontrado" },
        409: { description: "Proyecto ajeno, búsqueda deshabilitada/vencida o proyecto cerrado, persona incompatible o mensajería interna no aceptada" },
    },
});

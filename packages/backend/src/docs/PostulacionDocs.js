import { z } from "zod";
import { registry } from "../config/swagger.js";
import { cookieAuth } from "./AuthDocs.js";
import { colectivoPostulacionParamsSchema, revisionPostulacionParamsSchema, personaPostulacionParamsSchema, crearPostulacionSchema, postulacionResponseSchema, participanteProyectoParamsSchema, participacionPersonaParamsSchema, postulacionColectivoResponseSchema, postulacionAceptadaColectivoResponseSchema, postulacionSinDatosColectivoResponseSchema, listarPostulacionesPersonaQuerySchema } from "../schemas/PostulacionSchema.js";

const respuestaSchemaDoc = registry.register("Postulacion", postulacionResponseSchema);
const colectivoRespuestaSchemaDoc = registry.register("PostulacionColectivo", postulacionColectivoResponseSchema);
const aceptadaColectivoSchemaDoc = registry.register("PostulacionAceptadaColectivo", postulacionAceptadaColectivoResponseSchema);
const bajaColectivoSchemaDoc = postulacionSinDatosColectivoResponseSchema.extend({ estado: z.literal("BAJA") });
const rechazoColectivoSchemaDoc = postulacionSinDatosColectivoResponseSchema.extend({ estado: z.literal("RECHAZADA") });
const crearSchemaDoc = registry.register("CrearPostulacion", crearPostulacionSchema);
const respuestasAuth = {
    401: { description: "Sin sesión, o sesión inválida o vencida" },
    403: { description: "Rol no permitido o actor distinto al de la sesión" },
};

registry.registerPath({
    tags: ["Postulaciones"],
    method: "patch",
    path: "/api/colectivos/{colectivoId}/postulaciones/{id}/baja",
    summary: "Da de baja una única postulación aceptada de un perfil",
    description: "No requiere body. Verifica el colectivo y la pertenencia de la postulación. Cambia únicamente la postulación indicada de ACEPTADA a BAJA, con fechaBaja y origenBaja COLECTIVO fijados por el servidor. Conserva el historial y las fechas de postulación/revisión y libera solo el cupo de esa participación. Otras postulaciones de la misma persona, incluso en el mismo perfil o proyecto, no cambian. Admite proyecto o búsqueda cerrados. La escritura se condiciona al ID y estado ACEPTADA; una repetición o un cambio concurrente devuelve 409 sin sobrescribir la baja anterior. El DTO conserva el nombre de fantasía, presentación y habilidades, sin datos personales adicionales ni contactos de esta postulación; otra aceptación vigente del colectivo sigue habilitando sus propios datos. Requiere sesión COLECTIVO cuyo actorId coincida con colectivoId.",
    request: { params: revisionPostulacionParamsSchema },
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        ...respuestasAuth,
        200: {
            description: "Postulación dada de baja, con nombre de fantasía, presentación y habilidades, sin contactos",
            content: { "application/json": { schema: bajaColectivoSchemaDoc } },
        },
        400: { description: "Identificadores inválidos" },
        404: { description: "Colectivo o postulación no encontrado" },
        409: { description: "Postulación de otro colectivo, no aceptada o modificada durante la baja" },
    },
});

registry.registerPath({
    tags: ["Postulaciones"],
    method: "delete",
    path: "/api/colaboradores/{personaId}/proyectos/{proyectoId}/participacion",
    summary: "Da de baja la participación de una persona en todos los perfiles de un proyecto",
    description: "No requiere body. Verifica persona y proyecto y da de baja todas las postulaciones ACEPTADAS de esa persona en ese proyecto, incluidas anónimas, con fecha común y origenBaja PERSONA_COLABORADORA fijado por el servidor. Conserva historial y fechas de postulación/revisión, libera cupos y excluye esas participaciones de los listados vigentes. Pendientes, rechazadas, bajas anteriores y otros proyectos/personas no cambian. Puede ejecutarse con proyecto o búsqueda cerrados. Sin aceptadas, incluida una repetición, devuelve 409 sin modificar bajas anteriores. Reutiliza el guardado en lote del colectivo, sin garantía transaccional entre documentos ante fallos/concurrencia. Requiere sesión COLABORADORA cuyo actorId coincida con personaId.",
    request: { params: participacionPersonaParamsSchema },
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        ...respuestasAuth,
        200: {
            description: "Postulaciones dadas de baja con origen PERSONA_COLABORADORA, sin datos personales ni contactos",
            content: { "application/json": { schema: z.array(respuestaSchemaDoc) } },
        },
        400: { description: "Identificadores inválidos" },
        404: { description: "Persona colaboradora o proyecto no encontrado" },
        409: { description: "Sin participaciones aceptadas o estados modificados durante la baja" },
    },
});

registry.registerPath({
    tags: ["Postulaciones"],
    method: "delete",
    path: "/api/colectivos/{colectivoId}/proyectos/{proyectoId}/participantes/{personaId}",
    summary: "Desasocia una persona de todos los perfiles en los que participa en un proyecto",
    description: "No requiere body. El proyecto debe pertenecer al colectivo indicado. Da de baja todas las postulaciones ACEPTADAS de esa persona en ese proyecto, incluidas anónimas, con fechaBaja común y origenBaja COLECTIVO asignados por el servidor. Conserva registros y fechas de postulación/revisión. Pendientes, rechazadas, bajas anteriores, otras personas y otros proyectos no cambian. Puede ejecutarse con búsqueda o proyecto cerrados. La baja de cada postulación es permanente; las participaciones dejan de mostrarse y liberan cupo. Una repetición sin aceptadas devuelve 409 sin modificar fechas. La actualización usa un único updateMany condicionado al estado, sin transacción entre documentos; no garantiza atomicidad del conjunto ante fallos/concurrencia.",
    request: { params: participanteProyectoParamsSchema },
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        ...respuestasAuth,
        200: {
            description: "Postulaciones dadas de baja; historial conservado, personaId y personaColaboradora null",
            content: { "application/json": { schema: z.array(bajaColectivoSchemaDoc) } },
        },
        400: { description: "Identificadores inválidos" },
        404: { description: "Colectivo, proyecto o persona colaboradora no encontrado" },
        409: { description: "Proyecto de otro colectivo, sin participaciones aceptadas o estados modificados durante la baja" },
    },
});

registry.registerPath({
    tags: ["Postulaciones"],
    method: "get",
    path: "/api/colaboradores/{personaId}/postulaciones",
    summary: "Consulta la bandeja privada de postulaciones de la persona autenticada",
    description: "Solo puede consultarla una sesión COLABORADORA cuyo actorId coincida con personaId. Incluye todos los estados y las postulaciones anónimas propias; estado es un filtro opcional. Conserva el historial de bajas y el anonimato de los DTO: personaId es null en una postulación anónima. Devuelve resúmenes sin datos personales ni contactos. No es una consulta pública de participaciones.",
    request: { params: personaPostulacionParamsSchema, query: listarPostulacionesPersonaQuerySchema },
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        ...respuestasAuth,
        200: {
            description: "Postulaciones propias de todos los estados o del estado solicitado; lista vacía si no hay",
            content: { "application/json": { schema: z.array(respuestaSchemaDoc) } },
        },
        400: { description: "Identificador de persona o filtro de estado inválido" },
        404: { description: "Persona colaboradora no encontrada" },
    },
});

registry.registerPath({
    tags: ["Postulaciones"],
    method: "post",
    path: "/api/colaboradores/{personaId}/postulaciones",
    summary: "Postula una persona colaboradora a un perfil de un proyecto",
    description: "Requiere una persona, un proyecto y un perfil del proyecto existentes. La búsqueda debe estar habilitada, el proyecto no debe estar cerrado y busquedaAbiertaHasta no debe haber vencido. La persona debe poseer al menos una de las habilidades requeridas del perfil; una coincidencia parcial es suficiente. No exige cupo disponible; el límite se controla al aceptar. Guarda una postulación PENDIENTE con fecha de creación y sin revisión. esAnonima es opcional y vale false por defecto. Devuelve un resumen sin datos personales ni contactos; personaId es null si es anónima.",
    request: {
        params: personaPostulacionParamsSchema,
        body: { required: true, content: { "application/json": { schema: crearSchemaDoc } } },
    },
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        ...respuestasAuth,
        201: {
            description: "Postulación creada y pendiente de revisión por el colectivo",
            content: { "application/json": { schema: respuestaSchemaDoc } },
        },
        400: { description: "Parámetros o body inválidos" },
        404: { description: "Persona colaboradora, proyecto o perfil del proyecto no encontrado" },
        409: { description: "Búsqueda deshabilitada o vencida, proyecto cerrado o ninguna habilidad requerida coincidente" },
    },
});

registry.registerPath({
    tags: ["Postulaciones"],
    method: "get",
    path: "/api/colectivos/{colectivoId}/postulaciones",
    summary: "Lista las postulaciones recibidas por un colectivo",
    description: "Incluye las postulaciones de todos los perfiles de sus proyectos, con sus estados actuales. Devuelve una lista vacía si no hay postulaciones. Todos los estados incluyen resumenEvaluacion.habilidades con código y título de las habilidades actuales; una lista vacía indica que no hay habilidades declaradas. Las PENDIENTES, RECHAZADAS y BAJA agregan nombreFantasia y presentacion actuales en resumenEvaluacion, ambos pueden ser null, incluso si esAnonima es true. Ese resumen no incluye nombre real, apellido, cuentas ni medios de contacto. No se guardan copias históricas. Solo las ACEPTADAS incluyen personaId y personaColaboradora con datos personales, cuentas, habilidades y contactos vigentes, incluso si esAnonima es true. PENDIENTES, RECHAZADAS y BAJA devuelven ambos campos null. Cada postulación se evalúa por separado: una baja no oculta los datos de otra aceptada vigente. Las vistas públicas conservan su anonimato. Requiere sesión COLECTIVO cuyo actorId coincida con colectivoId.",
    request: { params: colectivoPostulacionParamsSchema },
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        ...respuestasAuth,
        200: {
            description: "Listado de postulaciones, posiblemente vacío",
            content: { "application/json": { schema: z.array(colectivoRespuestaSchemaDoc) } },
        },
        400: { description: "Identificador de colectivo inválido" },
        404: { description: "Colectivo no encontrado" },
    },
});

registry.registerPath({
    tags: ["Postulaciones"],
    method: "patch",
    path: "/api/colectivos/{colectivoId}/postulaciones/{id}/aceptacion",
    summary: "Acepta manualmente una postulación pendiente",
    description: "No requiere body. La postulación debe pertenecer a un proyecto del colectivo y su perfil debe tener cupo disponible. Guarda el estado ACEPTADA y la fecha de revisión. Devuelve personaId y personaColaboradora con los datos y contactos vigentes, también si esAnonima es true. El anonimato se mantiene en vistas públicas. No duplica esos datos en la postulación.",
    request: { params: revisionPostulacionParamsSchema },
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        ...respuestasAuth,
        200: {
            description: "Postulación aceptada",
            content: { "application/json": { schema: aceptadaColectivoSchemaDoc } },
        },
        400: { description: "Identificadores inválidos" },
        404: { description: "Colectivo o postulación no encontrado" },
        409: { description: "Postulación de otro colectivo, ya revisada o perfil sin cupo disponible" },
    },
});

registry.registerPath({
    tags: ["Postulaciones"],
    method: "patch",
    path: "/api/colectivos/{colectivoId}/postulaciones/{id}/rechazo",
    summary: "Rechaza manualmente una postulación pendiente",
    description: "No requiere body. La postulación debe pertenecer a un proyecto del colectivo. Guarda el estado RECHAZADA y la fecha de revisión. Puede rechazarse aunque el cupo esté completo. Devuelve personaId y personaColaboradora null y conserva nombre de fantasía, presentación y habilidades en resumenEvaluacion, sin contactos ni datos personales adicionales, sea anónima o no.",
    request: { params: revisionPostulacionParamsSchema },
    security: [{ [cookieAuth.name]: [] }],
    responses: {
        ...respuestasAuth,
        200: {
            description: "Postulación rechazada",
            content: { "application/json": { schema: rechazoColectivoSchemaDoc } },
        },
        400: { description: "Identificadores inválidos" },
        404: { description: "Colectivo o postulación no encontrado" },
        409: { description: "Postulación de otro colectivo o ya revisada" },
    },
});

import { z } from "zod";
import { registry } from "../config/swagger.js";
import { ColectivoSchema, actualizarColectivoSchema, colectivoResponseSchema, edicionColectivoParamsSchema, edicionColectivoHeadersSchema } from "../schemas/ColectivoSchema.js";

const colectivoSchemaDoc = registry.register("Colectivo", ColectivoSchema);
const colectivoRespuestaDoc = registry.register("ColectivoRespuesta", colectivoResponseSchema);

registry.registerPath({
    method: "post",
    path: "/api/colectivos",
    summary: "Crea un nuevo colectivo",
    request: { body: { content: { "application/json": { schema: colectivoSchemaDoc } } } },
    responses: {
        201: { description: "Colectivo creado" },
        400: { description: "Datos inválidos, o tipo de colectivo, país o provincia inexistente" },
    },
});

registry.registerPath({
    method: "get",
    path: "/api/colectivos/{colectivoId}",
    summary: "Busca un colectivo por su ID",
    request: { params: z.object({ colectivoId: z.string() }) },
    responses: {
        200: {
            description: "Colectivo encontrado",
            content: { "application/json": { schema: colectivoRespuestaDoc } },
        },
        404: { description: "Colectivo no encontrado" },
    },
});

registry.registerPath({
    method: "patch",
    path: "/api/colectivos/{colectivoId}",
    summary: "Actualiza nombre, descripción o ciudad del colectivo activo",
    description: "Requiere al menos un campo. Recorta texto: nombre mínimo 3, descripción mínimo 10, ciudad mínimo 3 si se informa. Ciudad null o vacía elimina ese dato; omitir conserva. Rechaza tipo, país, provincia, ID y campos ajenos. Valida todos los cambios antes de aplicarlos y guarda únicamente esos campos, sin upsert; un colectivo ausente no se crea. El header X-Colectivo-Id debe coincidir con el ID de URL: es un contexto falsificable de prueba, no autenticación. AUTH deberá reemplazarlo por identidad verificada. Conserva ColectivoDTO: tipo como objeto y ubicaciones nullable. No carga sus proyectos; para consultarlos usar GET /colectivos/:colectivoId/proyectos.",
    request: {
        params: edicionColectivoParamsSchema,
        headers: edicionColectivoHeadersSchema,
        body: { required: true, content: { "application/json": { schema: actualizarColectivoSchema } } },
    },
    responses: {
        200: { description: "Colectivo actualizado", content: { "application/json": { schema: colectivoRespuestaDoc } } },
        400: { description: "Body vacío, campos o identificadores inválidos, o header ausente/inválido" },
        403: { description: "El colectivo declarado no coincide con el recurso a modificar" },
        404: { description: "Colectivo inexistente o eliminado antes del guardado" },
    },
});

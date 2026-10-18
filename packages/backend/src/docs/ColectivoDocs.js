import { z } from "zod";
import { registry } from "../config/swagger.js";
import { ColectivoSchema } from "../schemas/ColectivoSchema.js";

const colectivoSchemaDoc = registry.register("Colectivo", ColectivoSchema);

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
            content: { "application/json": { schema: colectivoSchemaDoc } },
        },
        404: { description: "Colectivo no encontrado" },
    },
});
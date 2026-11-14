import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { registry } from "../config/swagger.js";
import { crearHabilidadSchema } from "../schemas/HabilidadSchema.js";

extendZodWithOpenApi(z);

const crearHabilidadDoc = registry.register("CrearHabilidad", crearHabilidadSchema);
const habilidadDoc = registry.register("Habilidad", z.object({
    id: z.string(),
    titulo: z.string(),
    codigo: z.string(),
    descripcion: z.string(),
}));

registry.registerPath({
    tags: ["Habilidades"],
    method: "post",
    path: "/api/habilidades",
    summary: "Registra una habilidad en el catálogo",
    description: "Recibe título y descripción no vacíos. El servidor asigna el ID y genera el código a partir del título: recorta extremos, pasa a minúsculas, quita tildes y reemplaza espacios por guiones bajos. Rechaza códigos ya existentes y campos adicionales en el cuerpo.",
    request: {
        body: { required: true, content: { "application/json": { schema: crearHabilidadDoc } } },
    },
    responses: {
        201: {
            description: "Habilidad creada con su ID y código",
            content: { "application/json": { schema: habilidadDoc } },
        },
        400: { description: "Título o descripción inválidos, o campos adicionales" },
        409: { description: "Ya existe una habilidad con el código generado" },
    },
});

registry.registerPath({
    tags: ["Habilidades"],
    method: "get",
    path: "/api/habilidades",
    summary: "Lista las habilidades del catálogo",
    responses: {
        200: {
            description: "Habilidades registradas; array vacío si no hay ninguna",
            content: { "application/json": { schema: z.array(habilidadDoc) } },
        },
    },
});

registry.registerPath({
    tags: ["Habilidades"],
    method: "get",
    path: "/api/habilidades/{codigo}",
    summary: "Consulta una habilidad por su código",
    description: "Busca el código exactamente como está almacenado; no vuelve a normalizar el parámetro recibido.",
    request: { params: z.object({ codigo: z.string().openapi({ example: "diseno_ux" }) }) },
    responses: {
        200: {
            description: "Habilidad encontrada",
            content: { "application/json": { schema: habilidadDoc } },
        },
        404: { description: "No existe una habilidad con ese código" },
    },
});

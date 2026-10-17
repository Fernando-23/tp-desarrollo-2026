import { z } from "zod";
import { registry } from "../config/swagger.js";
import { proyectoSchema } from "../schemas/ProyectoSchema.js";

const proyectoSchemaDoc = registry.register("Proyecto", proyectoSchema);

registry.registerPath({
    method: "post",
    path: "/api/proyectos",
    summary: "Crea un nuevo proyecto",
    request: { body: { content: { "application/json": { schema: proyectoSchemaDoc } } } },
    responses: { 201: { description: "Proyecto creado" } },
});

registry.registerPath({
    method: "patch",
    path: "/api/proyectos/{id}/cierre",
    summary: "Cierra un proyecto manualmente",
    request: { params: z.object({ id: z.string() }) },
    responses: { 200: { description: "Proyecto cerrado" } },
});

registry.registerPath({
    method: "get",
    path: "/api/proyectos",
    summary: "Obtiene el listado de todos los proyectos",
    responses: {
        200: {
            description: "Array con todos los proyectos",
            content: { "application/json": { schema: z.array(proyectoSchemaDoc) } },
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
            content: { "application/json": { schema: proyectoSchemaDoc } },
        },
        404: { description: "Proyecto no encontrado" },
    },
});

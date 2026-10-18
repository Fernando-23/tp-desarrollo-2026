import { z } from "zod";
import { registry } from "../config/swagger.js";
import { proyectoSchema } from "../schemas/ProyectoSchema.js";
import { busquedaProyectoSchema } from "../schemas/BusquedaProyectoSchema.js";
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

registry.registerPath({
    method: "get",
    path: "/api/proyectos/compatibles",
    summary: "Busca proyectos abiertos con algún perfil compatible con las habilidades de un colaborador",
    request: { query: busquedaProyectoSchema },
    responses: {
        200: {
            description: "Proyectos compatibles",
            content: { "application/json": { schema: z.array(proyectoSchemaDoc) } },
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

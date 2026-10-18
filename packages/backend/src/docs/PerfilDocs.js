import { z } from "zod";
import { registry } from "../config/swagger.js";
import { perfilSchema, actualizarPerfilSchema } from "../schemas/PerfilSchema.js";

const perfilCreacionDoc = registry.register("PerfilCreacion", perfilSchema);
const perfilActualizacionDoc = registry.register("PerfilActualizacion", actualizarPerfilSchema);

const perfilDoc = registry.register(
  "Perfil",
  perfilSchema.omit({ proyectoId: true }).extend({
    id: z.string().openapi({ example: "204835a7-d364-421f-8a65-ac2ec1ceaac9" }),
    proyecto: z.string().openapi({ example: "Plataforma de gestión de donaciones" }),
    habilidadesRequeridas: z.array(z.string()).openapi({ example: ["Desarrollo Backend"] }),
    habilidadesOpcionales: z.array(z.string()).openapi({ example: ["Node JS"] }),
  }),
);

registry.registerPath({
  method: "post",
  path: "/api/perfiles",
  summary: "Crea un nuevo perfil para un proyecto",
  request: { body: { content: { "application/json": { schema: perfilCreacionDoc } } } },
  responses: {
    201: {
      description: "Perfil creado",
      content: { "application/json": { schema: perfilDoc } },
    },
    400: { description: "Datos inválidos" },
    404: { description: "El proyecto o alguna de las habilidades no existe" },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/perfiles",
  summary: "Obtiene los perfiles de un proyecto",
  request: { query: z.object({ proyectoId: z.string() }) },
  responses: {
    200: {
      description: "Array con los perfiles del proyecto",
      content: { "application/json": { schema: z.array(perfilDoc) } },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/perfiles/{id}",
  summary: "Busca un perfil específico por su ID",
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: {
      description: "Perfil encontrado",
      content: { "application/json": { schema: perfilDoc } },
    },
    404: { description: "Perfil no encontrado" },
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/perfiles/{id}",
  summary: "Actualiza parcialmente un perfil",
  request: {
    params: z.object({ id: z.string() }),
    body: { content: { "application/json": { schema: perfilActualizacionDoc } } },
  },
  responses: {
    200: {
      description: "Perfil actualizado",
      content: { "application/json": { schema: perfilDoc } },
    },
    400: { description: "Datos inválidos" },
    404: { description: "El perfil o alguna de las habilidades no existe" },
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/perfiles/{id}",
  summary: "Elimina un perfil",
  request: { params: z.object({ id: z.string() }) },
  responses: {
    204: { description: "Perfil eliminado" },
    404: { description: "Perfil no encontrado" },
  },
});

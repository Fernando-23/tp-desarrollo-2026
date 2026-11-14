import { z } from "zod";
import { registry } from "../config/swagger.js";
import { perfilSchema, actualizarPerfilSchema } from "../schemas/PerfilSchema.js";
import { postulacionAceptadaPublicaResponseSchema } from "../schemas/PostulacionSchema.js";

const perfilCreacionDoc = registry.register("PerfilCreacion", perfilSchema);
const perfilActualizacionDoc = registry.register("PerfilActualizacion", actualizarPerfilSchema);
const perfilDoc = registry.register("Perfil", perfilSchema.required({ limiteColaboraciones: true, busquedaAbierta: true }).extend({
  id: z.string().openapi({ example: "204835a7-d364-421f-8a65-ac2ec1ceaac9" }),
  proyectoId: z.string().openapi({ description: "ID del proyecto al que pertenece el perfil" }),
  cuposDisponibles: z.number().int().nonnegative().nullable().openapi({ description: "Límite menos aceptadas, incluidas las anónimas; null indica sin límite." }),
  postulacionesAceptadas: z.array(postulacionAceptadaPublicaResponseSchema).openapi({ description: "Aceptadas públicas: personaPublica con ID y nombre de perfil. Anónimas: personaId y personaPublica null. Sin nombres civiles ni contactos." }),
}));
const paramsProyecto = z.object({ proyectoId: z.string() });
const paramsPerfil = paramsProyecto.extend({ perfilId: z.string() });

registry.registerPath({
  tags: ["Perfiles de proyecto"],
  method: "post",
  path: "/api/proyectos/{proyectoId}/perfiles",
  summary: "Agrega un perfil al proyecto y lo persiste dentro de él",
  description: "Solo el colectivo dueño de un proyecto no cerrado. La búsqueda del perfil se habilita por defecto y requiere también apertura del proyecto.",
  request: {
    params: paramsProyecto,
    body: { content: { "application/json": { schema: perfilCreacionDoc } } },
  },
  responses: {
    201: {
      description: "Perfil creado",
      headers: { Location: { description: "URL del perfil creado", schema: { type: "string" } } },
      content: { "application/json": { schema: perfilDoc } },
    },
    400: { description: "Datos inválidos" },
    404: { description: "El proyecto o alguna habilidad no existe" },
    409: { description: "El proyecto está cerrado" },
  },
});

registry.registerPath({
  tags: ["Perfiles de proyecto"],
  method: "get",
  path: "/api/proyectos/{proyectoId}/perfiles",
  summary: "Obtiene los perfiles persistidos de un proyecto",
  request: { params: paramsProyecto },
  responses: {
    200: {
      description: "Perfiles del proyecto; array vacío si no tiene",
      content: { "application/json": { schema: z.array(perfilDoc) } },
    },
    404: { description: "Proyecto no encontrado" },
  },
});

registry.registerPath({
  tags: ["Perfiles de proyecto"],
  method: "get",
  path: "/api/proyectos/{proyectoId}/perfiles/{perfilId}",
  summary: "Obtiene un perfil que pertenece al proyecto indicado",
  request: { params: paramsPerfil },
  responses: {
    200: { description: "Perfil encontrado", content: { "application/json": { schema: perfilDoc } } },
    404: { description: "Proyecto o perfil no encontrado en ese proyecto" },
  },
});

registry.registerPath({
  tags: ["Perfiles de proyecto"],
  method: "patch",
  path: "/api/proyectos/{proyectoId}/perfiles/{perfilId}",
  summary: "Actualiza un perfil embebido y persiste el proyecto",
  description: "Solo el colectivo dueño de un proyecto no cerrado. Conserva el ID y las postulaciones existentes. El límite no puede ser inferior a las colaboraciones aceptadas. busquedaAbierta permite cerrar o reabrir únicamente este perfil.",
  request: {
    params: paramsPerfil,
    body: { content: { "application/json": { schema: perfilActualizacionDoc } } },
  },
  responses: {
    200: { description: "Perfil actualizado", content: { "application/json": { schema: perfilDoc } } },
    400: { description: "Datos inválidos" },
    404: { description: "Proyecto, perfil o habilidad no encontrado" },
    409: { description: "Proyecto cerrado o límite inferior a las colaboraciones aceptadas" },
  },
});

registry.registerPath({
  tags: ["Perfiles de proyecto"],
  method: "delete",
  path: "/api/proyectos/{proyectoId}/perfiles/{perfilId}",
  summary: "Elimina el perfil del proyecto y persiste el cambio",
  description: "Solo el colectivo dueño de un proyecto no cerrado. Exige que el perfil no tenga postulaciones de ningún estado ni mensajes vinculados. No borra historial.",
  request: { params: paramsPerfil },
  responses: {
    204: { description: "Perfil eliminado" },
    409: { description: "Proyecto cerrado o perfil con postulaciones de cualquier estado o mensajes. Cerrar su búsqueda permite conservar el historial." },
    404: { description: "Proyecto o perfil no encontrado en ese proyecto" },
  },
});

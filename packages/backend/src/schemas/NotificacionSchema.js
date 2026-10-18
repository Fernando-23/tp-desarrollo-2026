import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

export const colectivoNotificacionParamsSchema = z.object({
    colectivoId: z.uuid(),
}).strict();

export const colaboradorNotificacionParamsSchema = z.object({
    id: z.uuid(),
}).strict();

export const crearNotificacionSchema = z.object({
    personaId: z.uuid(),
    proyectoId: z.uuid(),
    perfilId: z.uuid(),
    contenido: z.string().trim().min(1).openapi({ example: "Nos interesa tu colaboración como tester." }),
}).strict();

export const notificacionResponseSchema = z.object({
    id: z.uuid(),
    fecha: z.iso.datetime(),
    contenido: z.string(),
    colectivoId: z.uuid(),
    personaId: z.uuid(),
    proyectoId: z.uuid(),
    perfilId: z.uuid(),
}).strict();

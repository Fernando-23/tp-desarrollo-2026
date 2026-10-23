import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { EstadoPostulacion } from "../domain/enums/EstadoPostulacion.js";

extendZodWithOpenApi(z);

export const colectivoPostulacionParamsSchema = z.object({
    colectivoId: z.uuid(),
}).strict();

export const revisionPostulacionParamsSchema = colectivoPostulacionParamsSchema.extend({
    id: z.uuid(),
});

export const personaPostulacionParamsSchema = z.object({
    personaId: z.uuid(),
}).strict();

export const crearPostulacionSchema = z.object({
    proyectoId: z.uuid(),
    perfilId: z.uuid(),
    esAnonima: z.boolean().default(false),
}).strict();

export const postulacionResponseSchema = z.object({
    id: z.uuid(),
    personaId: z.uuid().nullable(),
    proyectoId: z.uuid(),
    perfilId: z.uuid(),
    fechaPostulacion: z.iso.datetime(),
    fechaRevision: z.iso.datetime().nullable(),
    estado: z.enum(Object.values(EstadoPostulacion)),
    esAnonima: z.boolean(),
}).strict();

export const postulacionAceptadaResponseSchema = postulacionResponseSchema.extend({
    estado: z.literal(EstadoPostulacion.ACEPTADA),
});

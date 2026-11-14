import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { EstadoPostulacion } from "../domain/enums/EstadoPostulacion.js";
import { OrigenBaja } from "../domain/enums/OrigenBaja.js";
import { cuentaSchema } from "./CuentaSchema.js";
import { medioDeContactoResponseSchema } from "./MedioDeContactoSchema.js";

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

export const participanteProyectoParamsSchema = colectivoPostulacionParamsSchema.extend({
    proyectoId: z.uuid(),
    personaId: z.uuid(),
});

export const participacionPersonaParamsSchema = personaPostulacionParamsSchema.extend({
    proyectoId: z.uuid(),
});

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
    fechaBaja: z.iso.datetime().nullable(),
    origenBaja: z.enum(Object.values(OrigenBaja)).nullable(),
}).strict();

export const postulacionAceptadaResponseSchema = postulacionResponseSchema.extend({
    estado: z.literal(EstadoPostulacion.ACEPTADA),
});

export const postulacionAceptadaPublicaResponseSchema = z.discriminatedUnion("esAnonima", [
    postulacionAceptadaResponseSchema.extend({
        esAnonima: z.literal(true), personaId: z.null(), personaPublica: z.null(),
    }),
    postulacionAceptadaResponseSchema.extend({
        esAnonima: z.literal(false), personaId: z.uuid(),
        personaPublica: z.object({ id: z.uuid(), nombreFantasia: z.string().nullable() }).strict(),
    }),
]).refine(postulacion => postulacion.esAnonima || postulacion.personaId === postulacion.personaPublica.id, {
    message: "La identidad pública debe coincidir con la persona de la participación",
});

const personaAceptadaResponseSchema = z.object({
    id: z.uuid(),
    nombreFantasia: z.string().nullable(),
    nombre: z.string().nullable(),
    apellido: z.string().nullable(),
    pronombres: z.array(z.string()),
    presentacion: z.string().nullable(),
    aceptaMensajeriaInterna: z.boolean(),
    cuentas: z.array(cuentaSchema),
    habilidades: z.array(z.object({
        titulo: z.string(),
        codigo: z.string(),
        descripcion: z.string(),
    }).strict()),
    mediosDeContacto: z.array(medioDeContactoResponseSchema),
}).strict();

const resumenEvaluacionSchema = z.object({
    habilidades: z.array(z.object({ codigo: z.string(), titulo: z.string() }).strict()),
}).strict();

export const postulacionAceptadaColectivoResponseSchema = postulacionAceptadaResponseSchema.extend({
    resumenEvaluacion: resumenEvaluacionSchema,
    personaId: z.uuid(),
    personaColaboradora: personaAceptadaResponseSchema,
});

export const postulacionSinDatosColectivoResponseSchema = postulacionResponseSchema.extend({
    resumenEvaluacion: resumenEvaluacionSchema.extend({
        nombreFantasia: z.string().nullable(),
        presentacion: z.string().nullable(),
    }),
    estado: z.enum([EstadoPostulacion.PENDIENTE, EstadoPostulacion.RECHAZADA, EstadoPostulacion.BAJA]),
    personaId: z.null(),
    personaColaboradora: z.null(),
});

export const postulacionColectivoResponseSchema = z.discriminatedUnion("estado", [
    postulacionAceptadaColectivoResponseSchema,
    postulacionSinDatosColectivoResponseSchema,
]);

export const listarPostulacionesPersonaQuerySchema = z
  .object({
    estado: z.preprocess(valor => (valor === "" ? undefined : valor), z.enum(Object.values(EstadoPostulacion)).optional()),
  })
  .strict();

import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { cuentaSchema } from './CuentaSchema.js';
import { medioDeContactoSchema } from './MedioDeContactoSchema.js';
extendZodWithOpenApi(z);

export const personaColaboradoraSchema = z.object({
    nombreFantasia: z.string().optional().openapi({ example: "DevCoder" }),
    nombre: z.string().optional().openapi({ example: "Juan" }),
    apellido: z.string().optional().openapi({ example: "Pérez" }),
    pronombres: z.array(z.string()).optional().openapi({ example: ["él", "ella"] }),
    presentacion: z.string().optional().openapi({ example: "Desarrollador backend junior con pasión por el open source." }),
    aceptaMensajeriaInterna: z.boolean().optional().openapi({ example: true }),
    cuentas: z.array(cuentaSchema).optional().default([]),
    mediosDeContacto: z.array(medioDeContactoSchema).optional(),
    habilidades: z.array(z.string()).optional().openapi({ example: ["dev_1"] }),
}).strict();

export const actualizarColaboradorSchema = z.object({
    nombreFantasia: z.string().optional().openapi({ example: "DevCoder Pro" }),
    nombre: z.string().optional().openapi({ example: "Juan Carlos" }),
    apellido: z.string().optional().openapi({ example: "Pérez Gómez" }),
    pronombres: z.array(z.string()).optional(),
    presentacion: z.string().optional(),
    aceptaMensajeriaInterna: z.boolean().optional().openapi({ example: false }),
    habilidades: z.array(z.string().trim().min(1)).optional().openapi({ example: ["react", "node.js"] }),
}).strict().refine(datos => Object.values(datos).some(valor => valor !== undefined), {
    message: "Debe indicar al menos un dato de la persona colaboradora",
});

// Respuesta del directorio público; los contactos se proyectan por separado.
export const colaboradorResponseSchema = z.object({
    id: z.string(),
    nombreFantasia: z.string().nullable(),
    nombre: z.string().nullable(),
    apellido: z.string().nullable(),
    pronombres: z.array(z.string()),
    presentacion: z.string().nullable(),
    aceptaMensajeriaInterna: z.boolean(),
    cuentas: z.array(cuentaSchema),
    habilidades: z.array(z.object({
        id: z.string(),
        codigo: z.string(),
        titulo: z.string(),
        descripcion: z.string(),
    }).strict()),
}).strict();

const habilidadCoincidenteSchema = z.object({ codigo: z.string(), titulo: z.string() }).strict();

export const colaboradorCompatibleResponseSchema = colaboradorResponseSchema.extend({
    coincidencia: z.object({
        nivel: z.enum(["TOTAL", "PARCIAL"]),
        cantidadRequeridas: z.number().int().positive(),
        cantidadCoincidentes: z.number().int().positive(),
        habilidadesFaltantes: z.array(habilidadCoincidenteSchema),
        habilidadesCoincidentes: z.array(habilidadCoincidenteSchema),
        habilidadesOpcionalesCoincidentes: z.array(habilidadCoincidenteSchema),
        cantidadOpcionalesCoincidentes: z.number().int().nonnegative(),
    }).strict(),
});

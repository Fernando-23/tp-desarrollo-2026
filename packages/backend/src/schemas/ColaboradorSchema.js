import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { cuentaSchema } from './CuentaSchema.js';
extendZodWithOpenApi(z);

const medioDeContactoSchema = z.object({
    tipo: z.enum(["EMAIL", "WHATSAPP", "SMS"]),
    valor: z.string().min(1),
}).strict();

export const personaColaboradoraSchema = z.object({
    nombreFantasia: z.string().optional().openapi({ example: "DevCoder" }),
    nombre: z.string().optional().openapi({ example: "Juan" }),
    apellido: z.string().optional().openapi({ example: "Pérez" }),
    pronombres: z.array(z.string()).optional().openapi({ example: ["él", "ella"] }),
    presentacion: z.string().optional().openapi({ example: "Desarrollador backend junior con pasión por el open source." }),
    cuentas: z.array(cuentaSchema).optional().default([]),
    mediosDeContacto: z.array(medioDeContactoSchema).optional(),    
    habilidades: z.array(z.string()).optional().openapi({ example: ["dev_1"] }),
    aceptaMensajeriaInterna: z.boolean().optional().openapi({ example: true })
}).strict();

export const mensajeriaInternaSchema = z.object({
    aceptaMensajeriaInterna: z.boolean().openapi({ example: true })
}).strict();

export const actualizarColaboradorSchema = z.object({
    nombreFantasia: z.string().optional().openapi({ example: "DevCoder Pro" }),
    nombre: z.string().optional().openapi({ example: "Juan Carlos" }),
    apellido: z.string().optional().openapi({ example: "Pérez Gómez" }),
    pronombres: z.array(z.string()).optional(),
    presentacion: z.string().optional()
}).strict();



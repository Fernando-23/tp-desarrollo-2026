import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

export const personaColaboradoraSchema = z.object({
    nombreFantasia: z.string().optional().openapi({ example: "DevCoder" }),
    nombre: z.string().optional().openapi({ example: "Juan" }),
    apellido: z.string().optional().openapi({ example: "Pérez" }),
    pronombres: z.array(z.string()).optional().openapi({ example: ["él", "ella"] }),
    presentacion: z.string().optional().openapi({ example: "Desarrollador backend junior con pasión por el open source." }),
    cuentas: z.array(z.any()).optional(),
    habilidades: z.array(z.any()).optional()
}).strict();

export const colaboracionRequestSchema = z.object({
    proyectoId: z.string().openapi({ example: "1710000000000" })
}).strict();
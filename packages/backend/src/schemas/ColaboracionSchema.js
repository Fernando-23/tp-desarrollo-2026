import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

export const colaboracionRequestSchema = z.object({
    proyectoId: z.string().openapi({ example: "1710000000000" }),
    esAnonima: z.boolean().optional().default(false).openapi({ example: false })
}).strict();

export const colaboracionResponseSchema = z.object({
    id: z.string().openapi({ example: "b1f5c6a2-0d3e-4c1a-9a55-1f2d3c4b5a69" }),
    fechaInscripcion: z.string().openapi({ example: "2026-10-18T03:00:00.000Z" }),
    esAnonima: z.boolean(),
    personaId: z.string().nullable().openapi({ description: "null si la colaboración es anónima" }),
    proyectoId: z.string(),
});
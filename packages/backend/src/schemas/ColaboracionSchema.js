import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

export const colaboracionRequestSchema = z.object({
    proyectoId: z.string().openapi({ example: "1710000000000" }),
    esAnonima: z.boolean().optional().default(false).openapi({ example: false })
}).strict();
import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

export const TipoCuentaEnum = z.enum(['GITHUB', 'GITLAB']);

export const cuentaSchema = z.object({
    nombreUsuario: z.string().min(1, "El nombre de usuario es obligatorio").openapi({ example: "devcoder_arg" }),
    tipo: TipoCuentaEnum.openapi({ example: "GITHUB" })
}).strict();

export const cuentaRequestSchema = cuentaSchema;
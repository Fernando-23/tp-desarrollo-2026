import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { perfilSchema } from "./PerfilSchema.js";

export { perfilSchema } from "./PerfilSchema.js";

extendZodWithOpenApi(z);

const HOY_INICIO_DIA = () => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return hoy;
};

export const proyectoSchema = z.object({
    titulo: z.string().min(3).openapi({ example: "Desarrollo App Solidaria" }),
    descripcion: z.string().min(10).openapi({ example: "Necesitamos una app para gestionar donaciones." }),
    colectivoId: z.string().openapi({ example: "col_123" }),
    busquedaAbierta: z.boolean().optional().openapi({
        description: "Habilita la búsqueda de colaboraciones. Si se omite, se crea abierta.", example: true,
    }),
    busquedaAbiertaHasta: z.iso.datetime({ offset: true }).nullable().optional().openapi({
        description: "Vencimiento de la búsqueda en formato ISO 8601 con zona horaria. Omitido o null indica sin vencimiento. Al alcanzar esta fecha la búsqueda deja de estar abierta.",
        example: "2030-06-01T12:00:00.000Z",
    }),
    fechaLimite: z.coerce.date()
        .refine((fecha) => fecha > HOY_INICIO_DIA(), {
            message: "La fecha límite debe ser posterior a la fecha actual",
        })
        .openapi({ example: "2026-12-31" }),
    enlaceSistemaEnFuncionamiento: z.url().openapi({ example: "https://app-solidaria.org" }),
    enlaceCodigoFuente: z.url().openapi({ example: "https://github.com/colectivo/app-solidaria" }),
    perfiles: z.array(perfilSchema).optional(),
}).strict();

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

const enlaceProyectoSchema = z.string().trim().url().regex(/^https?:\/\//i, "Debe ser una URL HTTP(S)");

export const proyectoSchema = z.object({
    titulo: z.string().min(3).openapi({ example: "Desarrollo App Solidaria" }),
    descripcion: z.string().min(10).openapi({ example: "Necesitamos una app para gestionar donaciones." }),
    // Opcional: el dueño sale de la sesión. Si se envía debe coincidir con el colectivo logueado.
    colectivoId: z.string().optional().openapi({ description: "Opcional; si se envía debe ser el colectivo de la sesión.", example: "col_123" }),
    busquedaAbierta: z.boolean().optional().openapi({
        description: "Habilita la búsqueda de colaboraciones. Si se omite, se crea abierta.", example: true,
    }),
    busquedaAbiertaHasta: z.iso.datetime({ offset: true })
        .refine((fecha) => new Date(fecha) > new Date(), {
            message: "La fecha de fin de búsqueda debe ser posterior a la fecha actual",
        })
        .nullable().optional().openapi({
        description: "Vencimiento de la búsqueda en formato ISO 8601 con zona horaria. Omitido o null indica sin vencimiento. Al alcanzar esta fecha la búsqueda deja de estar abierta.",
        example: "2030-06-01T12:00:00.000Z",
    }),
    fechaLimite: z.coerce.date()
        .refine((fecha) => fecha > HOY_INICIO_DIA(), {
            message: "La fecha límite debe ser posterior a la fecha actual",
        })
        .openapi({ example: "2026-12-31" }),
    enlaceSistemaEnFuncionamiento: enlaceProyectoSchema.nullable().optional().openapi({ description: "Opcional al crear; omitido o null indica sin enlace.", example: "https://app-solidaria.org" }),
    enlaceCodigoFuente: enlaceProyectoSchema.nullable().optional().openapi({ description: "Opcional al crear; omitido o null indica sin enlace.", example: "https://github.com/colectivo/app-solidaria" }),
    perfiles: z.array(perfilSchema).optional(),
}).strict();

export const actualizarProyectoSchema = z.object({
    titulo: z.string().trim().min(3).optional(),
    descripcion: z.string().trim().min(10).optional(),
    enlaceSistemaEnFuncionamiento: enlaceProyectoSchema.optional(),
    enlaceCodigoFuente: enlaceProyectoSchema.optional(),
}).strict().refine(datos => Object.values(datos).some(valor => valor !== undefined), {
    message: "Debe indicar al menos un dato del proyecto",
});

export const proyectosColectivoParamsSchema = z.object({
    colectivoId: z.uuid(),
}).strict();

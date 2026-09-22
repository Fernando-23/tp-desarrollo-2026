import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

const HOY_INICIO_DIA = () => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return hoy;
};

export const proyectoSchema = z.object({
    titulo: z.string().min(3).openapi({ example: "Desarrollo App Solidaria" }),
    descripcion: z.string().min(10).openapi({ example: "Necesitamos una app para gestionar donaciones." }),
    unidadCompromiso: z.enum(["HORAS_TOTALES", "HORAS_SEMANALES", "HORAS_MENSUALES"]),
    cantidadHoras: z.number().int().positive().openapi({ example: 40 }),
    modalidadesColaboracion: z
        .array(z.enum(["GRATUITA", "CON_INCENTIVO_ECONOMICO", "CON_POSIBILIDAD_CONTRATACION"]))
        .min(1),
    colectivoId: z.string().openapi({ example: "col_123" }),
    habilidadesRequeridas: z.array(z.string()).min(1).openapi({ example: ["desarrollo_web_react", "node_js"] }),
    fechaLimite: z.coerce.date()
        .refine((fecha) => fecha > HOY_INICIO_DIA(), {
            message: "La fecha límite debe ser posterior a la fecha actual",
        })
        .openapi({ example: "2026-12-31" }),
}).strict();
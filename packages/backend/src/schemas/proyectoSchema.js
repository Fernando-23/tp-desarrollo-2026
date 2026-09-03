import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

export const proyectoSchema = z.object({
    titulo: z.string().min(3).openapi({ example: "Limpieza de la plaza central" }),
    descripcion: z.string().min(10).openapi({ example: "Jornada comunitaria de recolección." }),
    unidadCompromiso: z.enum(["HORAS_TOTALES", "HORAS_SEMANALES", "HORAS_MENSUALES"]),
    cantidadHoras: z.number().int().positive().openapi({ example: 15 }),
    modalidadesColaboracion: z
        .array(z.enum(["GRATUITA", "CON_INCENTIVO_ECONOMICO", "CON_POSIBILIDAD_CONTRATACION"]))
        .min(1),
    colectivo: z.any(),
}).strict();
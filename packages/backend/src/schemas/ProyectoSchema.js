import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

const HOY_INICIO_DIA = () => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return hoy;
};

export const perfilSchema = z.object({
    nombre: z.string().min(1).openapi({ example: "Tester" }),
    descripcion: z.string().min(1).openapi({ example: "Persona que arme y mantenga los tests." }),
    unidadCompromiso: z.enum(["HORAS_TOTALES", "HORAS_SEMANALES", "HORAS_MENSUALES"]),
    cantidadHoras: z.number().int().positive().openapi({ example: 5 }),
    modalidadesColaboracion: z
        .array(z.enum(["GRATUITA", "CON_INCENTIVO_ECONOMICO", "CON_POSIBILIDAD_CONTRATACION"]))
        .min(1),
    habilidadesRequeridas: z.array(z.string()).min(1).openapi({ example: ["testing_e2e_cypress"] }),
    habilidadesOpcionales: z.array(z.string()).optional().openapi({ example: ["soap_ui"] }),
}).strict();

export const proyectoSchema = z.object({
    titulo: z.string().min(3).openapi({ example: "Desarrollo App Solidaria" }),
    descripcion: z.string().min(10).openapi({ example: "Necesitamos una app para gestionar donaciones." }),
    colectivoId: z.string().openapi({ example: "col_123" }),
    fechaLimite: z.coerce.date()
        .refine((fecha) => fecha > HOY_INICIO_DIA(), {
            message: "La fecha límite debe ser posterior a la fecha actual",
        })
        .openapi({ example: "2026-12-31" }),
    enlaceSistemaEnFuncionamiento: z.url().openapi({ example: "https://app-solidaria.org" }),
    enlaceCodigoFuente: z.url().openapi({ example: "https://github.com/colectivo/app-solidaria" }),
    perfiles: z.array(perfilSchema).optional(),
}).strict();
import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

export const perfilSchema = z
  .object({
    nombre: z.string().min(3).openapi({ example: "Desarrollador Backend" }),
    descripcion: z.string().min(10).openapi({ example: "Buscamos un desarrollador backend que tenga experiencia en el diseño de APIs REST." }),
    unidadCompromiso: z.enum(["HORAS_TOTALES", "HORAS_SEMANALES", "HORAS_MENSUALES"]),
    cantidadHoras: z.number().int().positive().openapi({ example: 40 }),
    modalidadesColaboracion: z.array(z.enum(["GRATUITA", "CON_INCENTIVO_ECONOMICO", "CON_POSIBILIDAD_CONTRATACION"])).min(1),
    habilidadesRequeridas: z
      .array(z.string())
      .min(1)
      .openapi({ example: ["desarrollo_backend", "node_js", "express"] }),
    habilidadesOpcionales: z
      .array(z.string())
      .openapi({ example: ["java", "python", "django"] }),
  })
  .strict();

export const actualizarPerfilSchema = perfilSchema.partial();

export const validarePerfilSchema = data => perfilSchema.safeParse(data);

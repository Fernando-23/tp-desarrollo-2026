import { z } from "zod";
import { ModalidadColaboracion } from "../domain/enums/ModalidadColaboracion.js";

const filtrosProyecto = {
    habilidades: z.union([z.string().trim().min(1), z.array(z.string().trim().min(1)).min(1)])
        .transform(valor => [...new Set(Array.isArray(valor) ? valor : [valor])]).optional(),
    modalidad: z.enum(Object.values(ModalidadColaboracion)).optional(),
    orden: z.enum(["recientes", "antiguos"]).optional(),
    abiertos: z.enum(["0", "1"]).transform(valor => valor === "1").optional(),
};

export const listadoProyectosSchema = z.object({
    ...filtrosProyecto,
    colaboradorId: z.uuid().optional(),
}).strict();

export const busquedaProyectoSchema = z.object({
    colaboradorId: z.uuid(),
    q: z.string().trim().optional(),
    ...filtrosProyecto,
}).strict();


export const busquedaProyectoInputSchema = z.object({
  q: z.string().trim(),
  colaboradorId: z.uuid().optional(),
  ...filtrosProyecto,
}).strict();

export const busquedaProyectosColectivoSchema = z.object({ q: z.string().trim().optional() }).strict();

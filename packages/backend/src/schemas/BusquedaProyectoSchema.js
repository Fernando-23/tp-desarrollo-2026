import { z } from "zod";
import { ModalidadColaboracion } from "../domain/enums/ModalidadColaboracion.js";

const filtrosProyecto = {
    habilidades: z.union([z.string().trim().min(1), z.array(z.string().trim().min(1)).min(1)])
        .transform(valor => [...new Set(Array.isArray(valor) ? valor : [valor])]).optional(),
    modalidad: z.enum(Object.values(ModalidadColaboracion)).optional(),
    orden: z.enum(["recientes", "antiguos"]).optional(),
    abiertos: z.enum(["0", "1"]).transform(valor => valor === "1").optional(),
};

export const LIMITE_POR_PAGINA = 12;
export const LIMITE_MAXIMO_POR_PAGINA = 50;

// Opcionales: sin pagina ni limite la respuesta sigue siendo el array completo.
const paginacion = {
    pagina: z.coerce.number().int().min(1).optional(),
    limite: z.coerce.number().int().min(1).max(LIMITE_MAXIMO_POR_PAGINA).optional(),
};

// Separa la paginación de los filtros; devuelve null si no se pidió ninguna página.
export const separarPaginacion = ({ pagina, limite, ...resto }) => ({
    paginacion: pagina === undefined && limite === undefined ? null : { pagina: pagina ?? 1, limite: limite ?? LIMITE_POR_PAGINA },
    resto,
});

export const listadoProyectosSchema = z.object({
    ...filtrosProyecto,
    ...paginacion,
    colaboradorId: z.uuid().optional(),
}).strict();

export const busquedaProyectoSchema = z.object({
    colaboradorId: z.uuid(),
    q: z.string().trim().optional(),
    ...filtrosProyecto,
    ...paginacion,
}).strict();


export const busquedaProyectoInputSchema = z.object({
  q: z.string().trim(),
  colaboradorId: z.uuid().optional(),
  ...filtrosProyecto,
  ...paginacion,
}).strict();

export const busquedaProyectosColectivoSchema = z.object({ q: z.string().trim().optional() }).strict();

import {z} from "zod";


export const ColectivoSchema = z.object({
    nombre: z.string().min(3),
    descripcion: z.string().min(10),
    pais: z.string().min(3).optional(),
    provincia: z.string().min(3).optional(),
    ciudad: z.string().min(3).optional(),
    tipo: z.string()
}).strict();

export const edicionColectivoParamsSchema = z.object({ colectivoId: z.uuid() }).strict();

// Contexto declarativo de prueba; AUTH deberá aportar una identidad verificada.
export const edicionColectivoHeadersSchema = z.object({ "x-colectivo-id": z.uuid() });

export const actualizarColectivoSchema = z.object({
    nombre: z.string().trim().min(3).optional(),
    descripcion: z.string().trim().min(10).optional(),
    ciudad: z.string().trim()
        .refine(valor => valor === "" || valor.length >= 3, { message: "La ciudad debe tener al menos 3 caracteres o quedar vacía." })
        .transform(valor => valor || null).nullable().optional(),
}).strict().refine(datos => Object.values(datos).some(valor => valor !== undefined), {
    message: "Debe indicar al menos un dato del colectivo.",
});

export const colectivoResponseSchema = z.object({
    id: z.string(),
    nombre: z.string(),
    descripcion: z.string(),
    tipo: z.object({ nombre: z.string() }).strict(),
    pais: z.string().nullable(),
    provincia: z.string().nullable(),
    ciudad: z.string().nullable(),
    proyectos: z.array(z.unknown()),
}).strict();

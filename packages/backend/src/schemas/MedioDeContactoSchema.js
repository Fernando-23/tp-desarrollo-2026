import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { MedioDeContacto } from "../domain/MedioDeContacto.js";
import { TipoMedioContacto } from "../domain/enums/TipoMedioContacto.js";
import { DomainError } from "../domain/errors/DomainError.js";

extendZodWithOpenApi(z);

const datosMedioDeContactoSchema = z.object({
    tipo: z.enum(Object.values(TipoMedioContacto)),
    valor: z.string().trim().min(1).openapi({ example: "ana@example.com" }),
}).strict();

export const medioDeContactoSchema = datosMedioDeContactoSchema.superRefine((medio, contexto) => {
    try {
        MedioDeContacto.validarValor(medio.tipo, medio.valor);
    } catch (error) {
        if (!(error instanceof DomainError)) throw error;
        contexto.addIssue({ code: "custom", path: ["valor"], message: error.message });
    }
});

export const actualizarMedioDeContactoSchema = datosMedioDeContactoSchema.partial().refine(datos => Object.values(datos).some(valor => valor !== undefined), {
    message: "Debe indicar el tipo y/o valor del medio de contacto",
});

export const medioDeContactoResponseSchema = datosMedioDeContactoSchema.extend({
    id: z.uuid(),
});

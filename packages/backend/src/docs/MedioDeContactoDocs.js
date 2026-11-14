import { z } from "zod";
import { registry } from "../config/swagger.js";
import { medioDeContactoSchema, actualizarMedioDeContactoSchema, medioDeContactoResponseSchema } from "../schemas/MedioDeContactoSchema.js";

const crearSchemaDoc = registry.register("CrearMedioDeContacto", medioDeContactoSchema);
const actualizarSchemaDoc = registry.register("ActualizarMedioDeContacto", actualizarMedioDeContactoSchema);
const respuestaSchemaDoc = registry.register("MedioDeContacto", medioDeContactoResponseSchema);
const colaboradorParams = z.object({ id: z.string() });
const medioParams = z.object({ id: z.string(), medioId: z.string() });
const rutaColeccion = "/api/colaboradores/{id}/medios-de-contacto";
const rutaIndividual = `${rutaColeccion}/{medioId}`;

registry.registerPath({
    tags: ["Medios de contacto"],
    method: "get",
    path: rutaColeccion,
    summary: "Lista los medios de contacto del colaborador",
    request: { params: colaboradorParams },
    responses: {
        200: {
            description: "Medios de contacto registrados; puede ser una lista vacía",
            content: { "application/json": { schema: z.array(respuestaSchemaDoc) } },
        },
        404: { description: "Persona colaboradora no encontrada" },
    },
});

registry.registerPath({
    tags: ["Medios de contacto"],
    method: "post",
    path: rutaColeccion,
    summary: "Agrega un medio de contacto al colaborador",
    description: "Email con formato válido; WhatsApp/SMS con + y entre 8 y 15 dígitos. Varios medios del mismo tipo son válidos si tienen valores diferentes. La aceptación de mensajería interna se modifica en el PATCH de la persona.",
    request: {
        params: colaboradorParams,
        body: { content: { "application/json": { schema: crearSchemaDoc } } },
    },
    responses: {
        201: {
            description: "Medio creado con ID asignado por el servidor",
            headers: { Location: { description: "Ruta del medio creado", schema: { type: "string" } } },
            content: { "application/json": { schema: respuestaSchemaDoc } },
        },
        400: { description: "Datos del medio inválidos" },
        404: { description: "Persona colaboradora no encontrada" },
        409: { description: "Medio duplicado para este colaborador" },
    },
});

registry.registerPath({
    tags: ["Medios de contacto"],
    method: "get",
    path: rutaIndividual,
    summary: "Consulta un medio de contacto del colaborador",
    request: { params: medioParams },
    responses: {
        200: {
            description: "Medio de contacto encontrado",
            content: { "application/json": { schema: respuestaSchemaDoc } },
        },
        404: { description: "Persona o medio de contacto no encontrado para esa persona" },
    },
});

registry.registerPath({
    tags: ["Medios de contacto"],
    method: "patch",
    path: rutaIndividual,
    summary: "Modifica únicamente el medio de contacto indicado",
    description: "Admite tipo y/o valor, conservando campos omitidos y el ID. Valida el medio resultante antes de modificarlo; no altera los otros medios ni la aceptación de mensajería. Rechaza cuerpo vacío, campos ajenos y duplicados.",
    request: {
        params: medioParams,
        body: { content: { "application/json": { schema: actualizarSchemaDoc } } },
    },
    responses: {
        200: {
            description: "Medio de contacto actualizado",
            content: { "application/json": { schema: respuestaSchemaDoc } },
        },
        400: { description: "Datos del medio resultante inválidos" },
        404: { description: "Persona o medio de contacto no encontrado para esa persona" },
        409: { description: "Medio duplicado para este colaborador" },
    },
});

registry.registerPath({
    tags: ["Medios de contacto"],
    method: "delete",
    path: rutaIndividual,
    summary: "Elimina únicamente el medio de contacto indicado",
    request: { params: medioParams },
    responses: {
        204: { description: "Medio eliminado; respuesta sin cuerpo" },
        404: { description: "Persona o medio de contacto no encontrado para esa persona" },
    },
});

import { z } from "zod";
import { registry } from "../config/swagger.js";
import { proyectoSchema, actualizarProyectoSchema, proyectosColectivoParamsSchema } from "../schemas/ProyectoSchema.js";
import { colaboradorCompatibleResponseSchema } from "../schemas/ColaboradorSchema.js";
import { perfilSchema } from "../schemas/PerfilSchema.js";
import { busquedaProyectoSchema, busquedaProyectoInputSchema, busquedaProyectosColectivoSchema, listadoProyectosSchema } from "../schemas/BusquedaProyectoSchema.js";
import { postulacionAceptadaPublicaResponseSchema } from "../schemas/PostulacionSchema.js";
import { actualizarHitosSchema, hitosParamsSchema } from "../schemas/HitoSchema.js";
const proyectoSchemaDoc = registry.register("Proyecto", proyectoSchema);
const proyectoActualizacionDoc = registry.register("ProyectoActualizacion", actualizarProyectoSchema);
const fechaDoc = z.iso.datetime();
const proyectoRespuestaDoc = registry.register("ProyectoRespuesta", z.object({
    id: z.string(),
    titulo: z.string(),
    descripcion: z.string(),
    estado: z.enum(["PUBLICADO", "CERRADO"]),
    fechaAlta: fechaDoc,
    fechaLimite: fechaDoc,
    fechaCierre: fechaDoc.nullable(),
    busquedaAbierta: z.boolean().openapi({ description: "Configuración de apertura. La búsqueda efectiva requiere además proyecto no cerrado y fecha de vencimiento no alcanzada." }),
    busquedaAbiertaHasta: fechaDoc.nullable().openapi({ description: "Vencimiento de búsqueda; null indica sin vencimiento." }),
    enlaceSistemaEnFuncionamiento: z.url().nullable(),
    enlaceCodigoFuente: z.url().nullable(),
    colectivo: z.string(),
    colectivoId: z.string().openapi({ description: "Identificador del colectivo propietario del proyecto." }),
    perfiles: z.array(perfilSchema.required({ limiteColaboraciones: true, busquedaAbierta: true }).extend({
        id: z.string(),
        cuposDisponibles: z.number().int().nonnegative().nullable().openapi({ description: "Límite menos aceptadas, incluidas las anónimas; null indica sin límite. Pendientes, rechazadas y bajas no ocupan cupo." }),
        postulacionesAceptadas: z.array(postulacionAceptadaPublicaResponseSchema).openapi({ description: "Participaciones aceptadas. Las públicas incluyen solo ID y nombre de perfil en personaPublica; las anónimas tienen personaId y personaPublica null. No expone nombres civiles ni contactos." }),
    })),
}));

const coincidenciaPerfilDoc = registry.register("CoincidenciaPerfil", z.object({
    nivel: z.enum(["TOTAL", "PARCIAL"]),
    cantidadRequeridas: z.number().int().positive(),
    cantidadCoincidentes: z.number().int().positive(),
    habilidadesFaltantes: z.array(z.object({ codigo: z.string(), titulo: z.string() })),
}));
const proyectoBusquedaRespuestaDoc = registry.register("ProyectoBusquedaRespuesta", proyectoRespuestaDoc.extend({
    perfilesCoincidentes: z.array(z.string()).optional().openapi({ description: "IDs de perfiles que cumplen los filtros de habilidades, modalidad y apertura en el mismo perfil. Se incluye al aplicar alguno de esos filtros; perfiles conserva la información completa del proyecto." }),
    perfiles: z.array(proyectoRespuestaDoc.shape.perfiles.element.extend({
        coincidencia: coincidenciaPerfilDoc.nullable().optional().openapi({ description: "Presente al solicitar colaboradorId: TOTAL, PARCIAL o null si no coincide ninguna habilidad requerida. Sin colaboradorId se omite. La evaluación no excluye proyectos ni perfiles sin coincidencia." }),
    })),
}));
const proyectoCompatibleRespuestaDoc = registry.register("ProyectoCompatibleRespuesta", proyectoRespuestaDoc.extend({
    perfilesCoincidentes: z.array(z.string()).optional().openapi({ description: "IDs de perfiles que cumplen habilidades seleccionadas, modalidad y compatibilidad en el mismo perfil. Se incluye cuando se filtra por habilidades, modalidad o apertura; perfiles conserva la información completa del proyecto." }),
    perfiles: z.array(proyectoRespuestaDoc.shape.perfiles.element.extend({
        coincidencia: coincidenciaPerfilDoc.nullable().openapi({ description: "Comparación con las habilidades vigentes del colaborador, por código y sin contar duplicados ni opcionales. Null si no coincide ninguna requerida de este perfil." }),
    })),
}));

const paginaDoc = (nombre, itemDoc) => registry.register(nombre, z.object({
    items: z.array(itemDoc),
    total: z.number().int().nonnegative().openapi({ description: "Cantidad total de proyectos que cumplen los filtros, sin contar la paginación." }),
    pagina: z.number().int().positive(),
    limite: z.number().int().positive(),
    totalPaginas: z.number().int().nonnegative().openapi({ description: "Cero si no hay resultados." }),
}));
const paginaBusquedaDoc = paginaDoc("PaginaProyectosBusqueda", proyectoBusquedaRespuestaDoc);
const paginaCompatiblesDoc = paginaDoc("PaginaProyectosCompatibles", proyectoCompatibleRespuestaDoc);
const descripcionPaginacion = " Paginación opcional: con pagina (desde 1) o limite (1 a 50, 12 por defecto) responde un objeto { items, total, pagina, limite, totalPaginas } ordenado por fechaAlta según orden (recientes por defecto) con desempate por ID; una página posterior a la última devuelve items vacío. Sin esos parámetros responde el array completo.";

const hitoRespuestaDoc = registry.register("HitoRespuesta", z.object({
    id: z.string(),
    fecha: fechaDoc,
    descripcion: z.string(),
    porcentajeConcrecion: z.number().int().min(0).max(100).openapi({ description: "Porcentaje acumulado; las nuevas escrituras exigen enteros de 1 a 100. La lectura admite históricos en cero." }),
}));
const proyectoDetalleRespuestaDoc = registry.register("ProyectoDetalleRespuesta", proyectoRespuestaDoc.extend({
    versionHitos: z.number().int().nonnegative().openapi({ description: "Versión necesaria para guardar el historial sin sobrescribir cambios simultáneos. Cero para proyectos sin edición de hitos." }),
    hitos: z.array(hitoRespuestaDoc).openapi({ description: "Orden elegido por el colectivo. Históricos sin edición conservan el orden por fecha hasta su primer guardado." }),
    porcentajeAvance: z.number().int().min(0).max(100).nullable().openapi({ description: "Porcentaje del último hito del orden guardado; históricos sin edición usan fecha. Null si no hay hitos. Borrar o corregir el último puede reducir el avance; cerrar no lo modifica." }),
}));

registry.registerPath({
    tags: ["Hitos"],
    method: "patch", path: "/api/proyectos/{proyectoId}/hitos",
    summary: "Guarda el historial completo de hitos, incluido su orden",
    description: "Solo el colectivo dueño. Reemplazo atómico: IDs existentes conservan su fecha, entradas sin ID crean hitos con fecha del servidor y los IDs omitidos se eliminan. Exige descripciones de al menos 3 caracteres, porcentajes enteros de 1 a 100 estrictamente crecientes e IDs únicos pertenecientes al proyecto. [] elimina todos. versionHitos debe ser la de la lectura inicial. No modifica perfiles ni otros datos del proyecto.",
    security: [{ cookieAuth: [] }],
    request: { params: hitosParamsSchema, body: { content: { "application/json": { schema: actualizarHitosSchema } } } },
    responses: {
        200: { description: "Historial y avance actualizados; versionHitos incrementada.", content: { "application/json": { schema: proyectoDetalleRespuestaDoc } } },
        400: { description: "Datos inválidos; porcentajes fraccionarios, fuera de rango o campos no editables." },
        401: { description: "Sin sesión." },
        403: { description: "Rol o colectivo sin permiso." },
        404: { description: "Proyecto o hito inexistente o ajeno al proyecto." },
        409: { description: "Porcentajes no crecientes, IDs repetidos o historial modificado por otra operación. No se guarda ningún cambio." },
    },
});

registry.registerPath({
    tags: ["Proyectos"],
    method: "patch",
    path: "/api/proyectos/{id}",
    summary: "Actualiza título, descripción y enlaces de un proyecto",
    description: "Actualización parcial. Requiere sesión de colectivo (cookie cav_token); solo el colectivo dueño puede editar.",
    security: [{ cookieAuth: [] }],
    request: {
        params: z.object({ id: z.string() }),
        body: { content: { "application/json": { schema: proyectoActualizacionDoc } } },
    },
    responses: {
        200: { description: "Datos actualizados; se conservan identidad, fechas, búsqueda, perfiles e hitos.", content: { "application/json": { schema: proyectoDetalleRespuestaDoc } } },
        400: { description: "Body vacío, campos no editables o datos inválidos." },
        401: { description: "Sin sesión o sesión vencida." },
        403: { description: "La sesión no es de un colectivo o el proyecto es de otro colectivo." },
        404: { description: "Proyecto no encontrado." },
    },
});

registry.registerPath({
    tags: ["Proyectos"],
    method: "post",
    path: "/api/proyectos",
    summary: "Crea un nuevo proyecto",
    description: "Requiere sesión de colectivo (cookie cav_token): el proyecto queda asociado al colectivo logueado. Ambos enlaces son opcionales: omitidos o null se guardan como null; si se informan deben ser HTTP(S). Admite perfiles omitidos o []. Proyecto y perfiles se guardan juntos; IDs, estado y fecha de publicación los genera el servidor.",
    security: [{ cookieAuth: [] }],
    request: { body: { content: { "application/json": { schema: proyectoSchemaDoc } } } },
    responses: { 201: {
        description: "Proyecto creado. Si se omiten los campos nuevos, búsqueda abierta sin vencimiento y perfiles sin límite.",
        content: { "application/json": { schema: proyectoRespuestaDoc } },
    },
        400: { description: "Datos del proyecto, enlaces o perfiles inválidos" },
        401: { description: "Sin sesión o sesión vencida" },
        403: { description: "La sesión no es de un colectivo, o el colectivoId del body es de otro" },
        404: { description: "Colectivo o habilidad inexistente" },
    },
});

registry.registerPath({
    tags: ["Proyectos"],
    method: "patch",
    path: "/api/proyectos/{id}/cierre",
    summary: "Cierra un proyecto manualmente",
    request: { params: z.object({ id: z.string() }) },
    responses: { 200: {
        description: "Proyecto cerrado; su búsqueda efectiva queda cerrada aunque busquedaAbierta conserve su configuración.",
        content: { "application/json": { schema: proyectoRespuestaDoc } },
    } },
});

registry.registerPath({
    tags: ["Proyectos"],
    method: "get",
    path: "/api/proyectos",
    summary: "Obtiene el listado de todos los proyectos",
    description: "Admite habilidades repetidas como parámetros (coincide alguna requerida), modalidad, abiertos=1 y orden=recientes o antiguos. Las condiciones de habilidades y modalidad se aplican al mismo perfil. Al especificar filtros se ordena por fechaAlta, recientes por defecto, con desempate por ID. Abiertos exige proyecto PUBLICADO, búsqueda habilitada y no vencida y un perfil con búsqueda habilitada que cumpla los otros filtros. colaboradorId es opcional y agrega coincidencias con sus habilidades vigentes, sin filtrar por compatibilidad ni excluir proyectos cerrados. perfilesCoincidentes identifica los perfiles que cumplen los filtros aplicados." + descripcionPaginacion,
    request: { query: listadoProyectosSchema },
    responses: {
        200: {
            description: "Array con todos los proyectos, o una página si se pidió pagina o limite",
            content: { "application/json": { schema: z.union([z.array(proyectoBusquedaRespuestaDoc), paginaBusquedaDoc]) } },
        },
        400: { description: "Filtros inválidos, modalidad u orden desconocidos, o pagina/limite fuera de rango." },
        404: { description: "Habilidad seleccionada o colaborador solicitado inexistente." },
    },
});

registry.registerPath({
    tags: ["Proyectos"],
    method: "get",
    path: "/api/proyectos/{id}",
    summary: "Busca un proyecto específico por su ID",
    request: { params: z.object({ id: z.string() }) },
    responses: {
        200: {
            description: "Proyecto encontrado",
            content: { "application/json": { schema: proyectoDetalleRespuestaDoc } },
        },
        404: { description: "Proyecto no encontrado" },
    },
});

registry.registerPath({
    tags: ["Proyectos"],
    method: "get",
    path: "/api/colectivos/{colectivoId}/proyectos",
    summary: "Lista los proyectos de un colectivo",
    description: "Consulta pública por propietario. El ID selecciona un recurso; no acredita una identidad autenticada. El filtro q opcional busca por título, descripción, nombre del colectivo y códigos de habilidades requeridas u opcionales, siempre dentro del colectivo indicado. Si q está vacío o solo tiene espacios, lista todos sus proyectos. Incluye proyectos cerrados y perfiles con aceptadas públicas, manteniendo el anonimato, sin historial de hitos.",
    request: { params: proyectosColectivoParamsSchema, query: busquedaProyectosColectivoSchema },
    responses: {
        200: { description: "Proyectos del colectivo, o un array vacío si no tiene proyectos", content: { "application/json": { schema: z.array(proyectoRespuestaDoc) } } },
        400: { description: "Identificador de colectivo o filtro q inválido" },
        404: { description: "Colectivo no encontrado" },
    },
});

registry.registerPath({
    tags: ["Proyectos"],
    method: "get",
    path: "/api/proyectos/compatibles",
    summary: "Busca proyectos abiertos con algún perfil compatible con las habilidades de un colaborador",
    description: "Consulta pública. El colaborador debe poseer al menos una habilidad requerida de algún perfil. Cada perfil informa coincidencia TOTAL si posee todas sus requeridas, PARCIAL si posee algunas, o null si no posee ninguna; incluye cantidades y habilidades faltantes. Las opcionales no condicionan la compatibilidad ni se mezclan requisitos de distintos perfiles. Excluye proyectos CERRADOS. Admite habilidades seleccionadas y modalidad, que deben coincidir en el mismo perfil compatible. abiertos=1 exige búsqueda del proyecto habilitada y no vencida y apertura en el mismo perfil compatible; orden=recientes o antiguos ordena por fechaAlta con desempate por ID. q es opcional y combina compatibilidad AND texto literal sobre título, descripción, nombre del colectivo y códigos de habilidades requeridas u opcionales. Omitido o vacío conserva todos los compatibles. Sin habilidades propias devuelve []. Cada proyecto aparece una sola vez e incluye perfiles completos y aceptadas con el mismo anonimato del catálogo; no modifica postulaciones ni filtra por cupos o mensajería." + descripcionPaginacion,
    request: { query: busquedaProyectoSchema },
    responses: {
        200: {
            description: "Proyectos con coincidencias totales o parciales por perfil, o una página si se pidió pagina o limite",
            content: { "application/json": { schema: z.union([z.array(proyectoCompatibleRespuestaDoc), paginaCompatiblesDoc]) } },
        },
        400: { description: "Falta el colaboradorId, UUID o texto inválido, parámetros repetidos o desconocidos, o pagina/limite fuera de rango" },
        404: { description: "Colaborador o habilidad seleccionada no encontrados" },
    },
});

registry.registerPath({
    tags: ["Proyectos"],
    method: "get",
    path: "/api/proyectos/{id}/perfiles/{perfilId}/colaboradores-compatibles",
    summary: "Busca colaboradoras con al menos una habilidad requerida de un perfil",
    request: { params: z.object({ id: z.string(), perfilId: z.string() }) },
    responses: {
        200: { description: "Personas con al menos una requerida coincidente. Incluye coincidencia TOTAL o PARCIAL, cantidades, requeridas coincidentes y faltantes y opcionales cubiertas, sin duplicados por código. Solo tener opcionales no permite aparecer. Ordena TOTAL antes de PARCIAL y luego por cantidad de opcionales cubiertas descendente. Desempata por nombre de fantasía alfabético en español, sin distinguir mayúsculas ni acentos; usa el ID si falta el alias y como último desempate. No filtra por mensajería, cupos o apertura. No incluye medios de contacto.", content: { "application/json": { schema: z.array(colaboradorCompatibleResponseSchema) } } },
        404: { description: "Proyecto o perfil no encontrado" },
    },
});
registry.registerPath({
    tags: ["Proyectos"],
  method: "get",
  path: "/api/proyectos/buscador",
  summary: "Busca proyectos por título, descripción, colectivo y habilidades de sus perfiles",
  description: "Consulta pública por coincidencia parcial literal, sin distinguir mayúsculas. Busca por nombre del colectivo y códigos de habilidades requeridas u opcionales, además de título y descripción. Recorta espacios en los extremos; q vacío devuelve una lista vacía. Admite los mismos filtros de habilidades, modalidad, abiertos y orden del catálogo, combinados con el texto. Habilidades y modalidad deben coincidir en el mismo perfil. colaboradorId es opcional y agrega coincidencias sin excluir resultados sin compatibilidad. perfilesCoincidentes identifica los perfiles que cumplen los filtros aplicados. Incluye las mismas participaciones aceptadas y el mismo anonimato del listado general." + descripcionPaginacion,
  request: {
    query: busquedaProyectoInputSchema,
  },
  responses: {
    200: {
      description: "Proyectos que coinciden con el texto, o una página si se pidió pagina o limite",
      content: { "application/json": { schema: z.union([z.array(proyectoBusquedaRespuestaDoc), paginaBusquedaDoc]) } },
    },
    400: { description: "Falta q, su tipo no es válido, hay parámetros desconocidos o pagina/limite fuera de rango" },
    404: { description: "Habilidad seleccionada o colaborador solicitado inexistente" },
  },
});

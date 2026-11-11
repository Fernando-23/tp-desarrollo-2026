import { colectivoPostulacionParamsSchema, revisionPostulacionParamsSchema, personaPostulacionParamsSchema, crearPostulacionSchema, participanteProyectoParamsSchema, participacionPersonaParamsSchema, listarPostulacionesPersonaQuerySchema } from "../schemas/PostulacionSchema.js";
import { PostulacionMapper } from "../mappers/PostulacionMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class PostulacionController {
    constructor(postulacionService) {
        this.postulacionService = postulacionService;
    }

    postular = async (req, res) => {
        const parametros = personaPostulacionParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const validacion = crearPostulacionSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const { proyectoId, perfilId, esAnonima } = validacion.data;
        const postulacion = await this.postulacionService.postular(parametros.data.personaId, proyectoId, perfilId, { esAnonima });
        res.status(201).json(PostulacionMapper.toDto(postulacion));
    };

    listarPorColectivo = async (req, res) => {
        const parametros = colectivoPostulacionParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const postulaciones = await this.postulacionService.listarPorColectivo(parametros.data.colectivoId);
        res.status(200).json(PostulacionMapper.toColectivoDtoList(postulaciones));
    };

    listarPorPersona = async (req, res) => {
      const parametros = personaPostulacionParamsSchema.safeParse(req.params);
      if (!parametros.success) throw new ValidationError(parametros.error.issues);

      const query = listarPostulacionesPersonaQuerySchema.safeParse(req.query);
      if (!query.success) throw new ValidationError(query.error.issues);

      const postulaciones = await this.postulacionService.listarPorPersona(
          parametros.data.personaId,
          { estado: query.data.estado }
      );
      res.status(200).json(PostulacionMapper.toDtoList(postulaciones));
    };

    aceptar = async (req, res) => {
        const parametros = revisionPostulacionParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const postulacion = await this.postulacionService.aceptar(parametros.data.colectivoId, parametros.data.id);
        res.status(200).json(PostulacionMapper.toColectivoDto(postulacion));
    };

    rechazar = async (req, res) => {
        const parametros = revisionPostulacionParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const postulacion = await this.postulacionService.rechazar(parametros.data.colectivoId, parametros.data.id);
        res.status(200).json(PostulacionMapper.toColectivoDto(postulacion));
    };

    darDeBajaPostulacion = async (req, res) => {
        const parametros = revisionPostulacionParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const postulacion = await this.postulacionService.darDeBajaPostulacion(parametros.data.colectivoId, parametros.data.id);
        res.status(200).json(PostulacionMapper.toColectivoDto(postulacion));
    };

    desanotarDelProyecto = async (req, res) => {
        const parametros = participanteProyectoParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const { colectivoId, proyectoId, personaId } = parametros.data;
        const postulaciones = await this.postulacionService.desanotarDelProyecto(colectivoId, proyectoId, personaId);
        res.status(200).json(PostulacionMapper.toColectivoDtoList(postulaciones));
    };

    darseDeBajaDelProyecto = async (req, res) => {
        const parametros = participacionPersonaParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const { personaId, proyectoId } = parametros.data;
        const postulaciones = await this.postulacionService.darseDeBajaDelProyecto(personaId, proyectoId);
        res.status(200).json(PostulacionMapper.toDtoList(postulaciones));
    };
}

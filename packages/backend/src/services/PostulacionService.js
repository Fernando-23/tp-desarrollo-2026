import { PostulacionNotFoundError } from "../domain/errors/PostulacionErrors.js";
import { ConflictError } from "../domain/errors/ConflictError.js";
import { ProyectoNotFoundError } from "../domain/errors/ProyectoErrors.js";
import { EstadoPostulacion } from "../domain/enums/EstadoPostulacion.js";

export class PostulacionService {
    constructor(postulacionRepository, proyectoRepository, colectivoService, colaboradorService) {
        this.postulacionRepository = postulacionRepository;
        this.proyectoRepository = proyectoRepository;
        this.colectivoService = colectivoService;
        this.colaboradorService = colaboradorService;
    }

    async postular(personaId, proyectoId, perfilId, { esAnonima = false } = {}) {
        const persona = await this.colaboradorService.obtenerColaboradorPorId(personaId);
        const proyecto = await this.proyectoRepository.findById(proyectoId);
        if (!proyecto) throw new ProyectoNotFoundError(proyectoId);

        const perfil = proyecto.obtenerPerfilPorId(perfilId);
        const postulacion = perfil.postular(persona, { esAnonima });
        return await this.postulacionRepository.save(postulacion);
    }

    async listarPorColectivo(colectivoId) {
        await this.colectivoService.obtenerColectivoPorId(colectivoId);

        const proyectos = await this.proyectoRepository.findByColectivoId(colectivoId);
        if (proyectos.length === 0) return [];

        return await this.postulacionRepository.findByProyectoIds(proyectos.map(proyecto => proyecto.id));
    }

    async listarAceptadasPorPersona(personaId) {
        await this.colaboradorService.obtenerColaboradorPorId(personaId);
        const postulaciones = await this.postulacionRepository.findByPersonaId(personaId);
        // La URL identifica a la persona: omitir anónimas para no revelar su vínculo.
        return postulaciones.filter(postulacion => postulacion.estado === EstadoPostulacion.ACEPTADA && !postulacion.esAnonima);
    }

    async aceptar(colectivoId, postulacionId) {
        const postulacion = await this._obtenerParaRevision(colectivoId, postulacionId);
        postulacion.aceptar();
        return await this.postulacionRepository.save(postulacion);
    }

    async rechazar(colectivoId, postulacionId) {
        const postulacion = await this._obtenerParaRevision(colectivoId, postulacionId);
        postulacion.rechazar();
        return await this.postulacionRepository.save(postulacion);
    }

    async _obtenerParaRevision(colectivoId, postulacionId) {
        await this.colectivoService.obtenerColectivoPorId(colectivoId);
        const postulacion = await this.postulacionRepository.findById(postulacionId);
        if (!postulacion) throw new PostulacionNotFoundError(postulacionId);

        if (postulacion.perfil.proyecto.colectivo.id !== colectivoId) {
            throw new ConflictError("La postulación no pertenece a un proyecto del colectivo indicado");
        }
        
        return postulacion;
    }
}

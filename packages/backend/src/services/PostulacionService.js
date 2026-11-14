import { PostulacionNotFoundError } from "../domain/errors/PostulacionErrors.js";
import { ConflictError } from "../domain/errors/ConflictError.js";
import { ProyectoNotFoundError } from "../domain/errors/ProyectoErrors.js";
import { OrigenBaja } from "../domain/enums/OrigenBaja.js";

export class PostulacionService {
    constructor(postulacionRepository, proyectoRepository, colectivoService, colaboradorService, webhookService = null) {
        this.postulacionRepository = postulacionRepository;
        this.proyectoRepository = proyectoRepository;
        this.colectivoService = colectivoService;
        this.colaboradorService = colaboradorService;
        this.webhookService = webhookService;
    }

    async postular(personaId, proyectoId, perfilId, { esAnonima = false } = {}) {
        const persona = await this.colaboradorService.obtenerColaboradorPorId(personaId);
        const proyecto = await this.proyectoRepository.findById(proyectoId);
        if (!proyecto) throw new ProyectoNotFoundError(proyectoId);
        // Sin las postulaciones existentes el perfil no puede detectar una postulación repetida.
        await this.postulacionRepository.cargarEnProyectos([proyecto]);

        const perfil = proyecto.obtenerPerfilPorId(perfilId);
        const postulacion = perfil.postular(persona, { esAnonima });
        const guardada = await this.postulacionRepository.save(postulacion);
        this._notificarSinBloquear(proyecto.colectivo.id, "postulacion.creada", { proyectoId, perfilId, postulacionId: guardada.id });
        return guardada;
    }

    async listarPorColectivo(colectivoId) {
        await this.colectivoService.obtenerColectivoPorId(colectivoId);

        const proyectos = await this.proyectoRepository.findByColectivoId(colectivoId);
        if (proyectos.length === 0) return [];

        return await this.postulacionRepository.findByProyectoIds(proyectos.map(proyecto => proyecto.id));
    }

    async listarPorPersona(personaId, { estado } = {}) {
        await this.colaboradorService.obtenerColaboradorPorId(personaId);
        const postulaciones = await this.postulacionRepository.findByPersonaId(personaId);
        return postulaciones.filter(postulacion => !estado || postulacion.estado === estado);
    }

    async aceptar(colectivoId, postulacionId) {
        const postulacion = await this._obtenerParaRevision(colectivoId, postulacionId);
        postulacion.aceptar();
        const guardada = await this.postulacionRepository.save(postulacion);
        this._notificarSinBloquear(colectivoId, "colaboracion.aceptada", { postulacionId: guardada.id, proyectoId: postulacion.perfil.proyecto.id });
        return guardada;
    }

    async darDeBajaPostulacion(colectivoId, postulacionId) {
        const postulacion = await this._obtenerParaRevision(colectivoId, postulacionId);
        postulacion.darDeBaja(OrigenBaja.COLECTIVO);
        const [guardada] = await this.postulacionRepository.guardarBajas([postulacion]);
        return guardada;
    }

    async desanotarDelProyecto(colectivoId, proyectoId, personaId) {
        await this.colectivoService.obtenerColectivoPorId(colectivoId);
        const proyecto = await this.proyectoRepository.findById(proyectoId);

        if (!proyecto) throw new ProyectoNotFoundError(proyectoId);
        if (proyecto.colectivo.id !== colectivoId) {
            throw new ConflictError("El proyecto no pertenece al colectivo indicado");
        }

        await this.colaboradorService.obtenerColaboradorPorId(personaId);
        return await this._darDeBajaParticipaciones(personaId, proyectoId, OrigenBaja.COLECTIVO);
    }

    async darseDeBajaDelProyecto(personaId, proyectoId) {
        await this.colaboradorService.obtenerColaboradorPorId(personaId);
        const proyecto = await this.proyectoRepository.findById(proyectoId);
        if (!proyecto) throw new ProyectoNotFoundError(proyectoId);

        return await this._darDeBajaParticipaciones(personaId, proyectoId, OrigenBaja.PERSONA_COLABORADORA);
    }

    async _darDeBajaParticipaciones(personaId, proyectoId, origen) {
        const postulaciones = await this.postulacionRepository.findAceptadasPorPersonaYProyecto(personaId, proyectoId);
        if (postulaciones.length === 0) {
            throw new ConflictError("La persona no tiene participaciones aceptadas en este proyecto");
        }

        const fechaBaja = new Date();
        for (const postulacion of postulaciones) postulacion.darDeBaja(origen, fechaBaja);
        return await this.postulacionRepository.guardarBajas(postulaciones);
    }

    async rechazar(colectivoId, postulacionId) {
        const postulacion = await this._obtenerParaRevision(colectivoId, postulacionId);
        postulacion.rechazar();
        const guardada = await this.postulacionRepository.save(postulacion);
        this._notificarSinBloquear(colectivoId, "postulacion.rechazada", {
            postulacionId: guardada.id,
            proyectoId: postulacion.perfil.proyecto.id
        });
        return guardada;
    }

    async _notificarSinBloquear(colectivoId, evento, datos) {
        if (!this.webhookService) return;
        try {
            await this.webhookService.notificarEvento(colectivoId, evento, datos);
        } catch (error) {
            console.error("No se pudo enviar webhook:", error);
        }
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

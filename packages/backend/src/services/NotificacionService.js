import { Notificacion } from "../domain/Notificacion.js";
import { ConflictError } from "../domain/errors/ConflictError.js";

export class NotificacionService {
    constructor(notificacionRepository, colectivoService, colaboradorService, proyectoService) {
        this.notificacionRepository = notificacionRepository;
        this.colectivoService = colectivoService;
        this.colaboradorService = colaboradorService;
        this.proyectoService = proyectoService;
    }

    async obtenerEnviadasPorColectivo(colectivoId) {
        await this.colectivoService.obtenerColectivoPorId(colectivoId);
        return await this.notificacionRepository.findByColectivoId(colectivoId);
    }

    async obtenerRecibidasPorPersona(personaId) {
        await this.colaboradorService.obtenerColaboradorPorId(personaId);
        return await this.notificacionRepository.findByPersonaId(personaId);
    }

    async enviar(colectivoId, { personaId, proyectoId, perfilId, contenido }) {
        const colectivo = await this.colectivoService.obtenerColectivoPorId(colectivoId);
        const persona = await this.colaboradorService.obtenerColaboradorPorId(personaId);
        const proyecto = await this.proyectoService.obtenerProyectoPorId(proyectoId);

        if (proyecto.colectivo.id !== colectivo.id) {
            throw new ConflictError("El proyecto no pertenece al colectivo emisor.");
        }
        if (proyecto.estaCerrado()) {
            throw new ConflictError("No se pueden enviar notificaciones sobre un proyecto cerrado.");
        }

        const perfil = proyecto.obtenerPerfilPorId(perfilId);
        if (!persona.encajaConPerfil(perfil)) {
            throw new ConflictError("La persona colaboradora no cumple las habilidades requeridas por el perfil.");
        }
        if (persona.aceptaMensajeriaInterna !== true) {
            throw new ConflictError("La persona colaboradora no acepta mensajería interna.");
        }

        const notificacion = new Notificacion({
            contenido,
            colectivo,
            personaColaboradora: persona,
            perfil,
        });
        
        const guardada = await this.notificacionRepository.save(notificacion);
        persona.agregarNotificacionRecibida(guardada);
        colectivo.agregarNotificacion(guardada);
        return guardada;
    }
}

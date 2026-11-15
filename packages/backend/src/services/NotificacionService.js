import { Notificacion } from "../domain/Notificacion.js";
import { MedioDeContacto } from "../domain/MedioDeContacto.js";
import { ConflictError } from "../domain/errors/ConflictError.js";

export class NotificacionService {
    constructor(notificacionRepository, colectivoService, colaboradorService, proyectoService, replicacionNotificacionService) {
        this.notificacionRepository = notificacionRepository;
        this.colectivoService = colectivoService;
        this.colaboradorService = colaboradorService;
        this.proyectoService = proyectoService;
        this.replicacionNotificacionService = replicacionNotificacionService;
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
        if (!proyecto.estaBusquedaAbierta()) {
            throw new ConflictError("No se pueden enviar invitaciones: la búsqueda del proyecto no está abierta.");
        }

        const perfil = proyecto.obtenerPerfilPorId(perfilId);
        if (!perfil.estaBusquedaAbierta()) throw new ConflictError("No se pueden enviar invitaciones: la búsqueda de este perfil está cerrada.");
        if (persona.aceptaMensajeriaInterna !== true) {
            throw new ConflictError("La persona colaboradora no acepta mensajería interna.");
        }
        if (!persona.poseeAlgunaHabilidad(perfil.habilidadesRequeridas)) {
            throw new ConflictError("La persona colaboradora necesita al menos una habilidad requerida del perfil.");
        }

        const notificacion = new Notificacion({
            contenido,
            colectivo,
            personaColaboradora: persona,
            perfil,
        });
        
        const medios = persona.mediosDeContacto.map(({ id, tipo, valor }) => new MedioDeContacto({ id, tipo, valor }));
        
        const guardada = await this.notificacionRepository.save(notificacion);

        persona.agregarNotificacionRecibida(guardada);
        colectivo.agregarNotificacion(guardada);

        const utilizados = await this.replicacionNotificacionService.replicar(guardada, medios);
        if (utilizados.length > 0) {
            utilizados.forEach(medio => guardada.agregarMedioExternoUtilizado(medio));
            await this.notificacionRepository.save(guardada);
        }

        return guardada;
    }
}

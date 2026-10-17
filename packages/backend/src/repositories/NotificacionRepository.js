export class NotificacionRepository {
    constructor() {
        this.notificacionesDb = new Map();
    }

    async save(notificacion) {
        this.notificacionesDb.set(notificacion.id, notificacion);
        return notificacion;
    }

    async findByColectivoId(colectivoId) {
        return Array.from(this.notificacionesDb.values())
            .filter(notificacion => notificacion.colectivo.id === colectivoId)
            .sort((primera, segunda) => segunda.fecha - primera.fecha);
    }

    async findByPersonaId(personaId) {
        return Array.from(this.notificacionesDb.values())
            .filter(notificacion => notificacion.personaColaboradora.id === personaId)
            .sort((primera, segunda) => segunda.fecha - primera.fecha);
    }
}

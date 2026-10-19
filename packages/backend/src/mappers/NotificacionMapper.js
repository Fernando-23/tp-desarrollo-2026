import { NotificacionDTO } from "../dto/NotificacionDTO.js";

export class NotificacionMapper {
    static toDto(notificacion) {
        if (!notificacion) return null;
        return new NotificacionDTO(notificacion);
    }

    static toDtoList(notificaciones) {
        if (!notificaciones) return [];
        return notificaciones.map(notificacion => this.toDto(notificacion));
    }
}

import { LogroDTO } from "../dto/LogroDTO.js";

export class LogroMapper {
    static toDTO(logro) {
        return new LogroDTO({
            id: logro.id,
            descripcion: logro.descripcion,
            porcentajeConcrecion: logro.porcentajeConcrecion,
            fecha: logro.fecha,
            proyectoId: logro.proyecto.id
        });
    }
}
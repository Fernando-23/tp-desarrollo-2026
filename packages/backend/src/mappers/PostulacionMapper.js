import { PostulacionDTO } from "../dto/PostulacionDTO.js";
import { EstadoPostulacion } from "../domain/enums/EstadoPostulacion.js";

export class PostulacionMapper {
    static toDto(postulacion) {
        if (!postulacion) return null;
        return new PostulacionDTO(postulacion);
    }

    static toDtoList(postulaciones) {
        if (!postulaciones) return [];
        return postulaciones.map(postulacion => this.toDto(postulacion));
    }

    static toDtoListAceptadas(postulaciones) {
        return this.toDtoList(postulaciones?.filter(postulacion => postulacion.estado === EstadoPostulacion.ACEPTADA));
    }
}

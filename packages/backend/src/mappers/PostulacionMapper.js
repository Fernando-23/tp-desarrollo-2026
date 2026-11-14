import { PostulacionDTO } from "../dto/PostulacionDTO.js";
import { PostulacionColectivoDTO } from "../dto/PostulacionColectivoDTO.js";
import { ParticipacionPublicaDTO } from "../dto/ParticipacionPublicaDTO.js";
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
        return (postulaciones ?? []).filter(postulacion => postulacion.estado === EstadoPostulacion.ACEPTADA)
            .map(postulacion => new ParticipacionPublicaDTO(postulacion));
    }

    static toColectivoDto(postulacion) {
        if (!postulacion) return null;
        return new PostulacionColectivoDTO(postulacion);
    }

    static toColectivoDtoList(postulaciones) {
        if (!postulaciones) return [];
        return postulaciones.map(postulacion => this.toColectivoDto(postulacion));
    }
}

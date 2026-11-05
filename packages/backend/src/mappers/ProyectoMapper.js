import { ProyectoDTO } from "../dto/ProyectoDTO.js";
import { ProyectoDetalleDTO } from "../dto/ProyectoDetalleDTO.js";

export class ProyectoMapper {
    
    static toDto(proyecto) {
        if (!proyecto) return null;
        return new ProyectoDTO(proyecto);
    }

    static toDetalleDto(proyecto) {
        if (!proyecto) return null;
        return new ProyectoDetalleDTO(proyecto);
    }

    
    static toDtoList(proyectos) {
        if (!proyectos) return [];
        return proyectos.map(proyecto => this.toDto(proyecto));
    }
}

import { ProyectoDTO } from "../dto/ProyectoDTO.js";

export class ProyectoMapper {
    
    static toDto(proyecto) {
        if (!proyecto) return null;
        return new ProyectoDTO(proyecto);
    }

    
    static toDtoList(proyectos) {
        if (!proyectos) return [];
        return proyectos.map(proyecto => this.toDto(proyecto));
    }
}
import { ProyectoDTO } from "../dto/ProyectoDTO.js";
import { ProyectoDetalleDTO } from "../dto/ProyectoDetalleDTO.js";
import { ProyectoCompatibleDTO } from "../dto/ProyectoCompatibleDTO.js";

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

    static toCompatiblesDtoList(resultados) {
        return resultados.map(({ proyecto, coincidencias, perfilesCoincidentes }) => new ProyectoCompatibleDTO(proyecto, coincidencias, perfilesCoincidentes));
    }
}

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

    static toPaginaDto(items, total, { pagina, limite }) {
        return { items, total, pagina, limite, totalPaginas: Math.ceil(total / limite) };
    }

    static toCompatiblesDtoList(resultados) {
        return this.toResultadosBusquedaDtoList(resultados);
    }

    static toResultadosBusquedaDtoList(resultados) {
        return resultados.map(({ proyecto, coincidencias, perfilesCoincidentes }) => {
            if (coincidencias !== undefined) return new ProyectoCompatibleDTO(proyecto, coincidencias, perfilesCoincidentes);
            const dto = new ProyectoDTO(proyecto);
            if (perfilesCoincidentes !== undefined) dto.perfilesCoincidentes = perfilesCoincidentes;
            return dto;
        });
    }
}

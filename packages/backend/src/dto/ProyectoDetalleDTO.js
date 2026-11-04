import { ProyectoDTO } from "./ProyectoDTO.js";
import { HitoDTO } from "./HitoDTO.js";

export class ProyectoDetalleDTO extends ProyectoDTO {
    constructor(proyecto) {
        super(proyecto);
        this.hitos = [...proyecto.hitos]
            .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
            .map(hito => new HitoDTO(hito));
        this.porcentajeAvance = proyecto.obtenerPorcentajeAvance();
    }
}

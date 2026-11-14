import { ProyectoDTO } from "./ProyectoDTO.js";
import { HitoDTO } from "./HitoDTO.js";

export class ProyectoDetalleDTO extends ProyectoDTO {
    constructor(proyecto) {
        super(proyecto);
        this.hitos = proyecto.obtenerHitosOrdenados().map(hito => new HitoDTO(hito));
        this.versionHitos = proyecto.versionHitos;
        this.porcentajeAvance = proyecto.obtenerPorcentajeAvance();
    }
}

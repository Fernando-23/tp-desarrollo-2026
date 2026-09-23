import { HabilidadDTO } from "../dto/HabilidadDTO.js";

export class HabilidadMapper {
  static toDTO(habilidad) {
    return new HabilidadDTO({
      id: habilidad.id,
      titulo: habilidad.titulo,
      codigo: habilidad.codigo,
      descripcion: habilidad.descripcion
    });
  }
}
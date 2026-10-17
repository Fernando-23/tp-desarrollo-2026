import { ColaboracionDTO } from "../dto/ColaboracionDTO.js";

export class ColaboracionMapper {
    static toDto(colaboracion, opciones = {}) {
        if (!colaboracion) return null;
        return new ColaboracionDTO(colaboracion, opciones);
    }

    static toDtoList(colaboraciones, opciones = {}) {
        if (!colaboraciones) return [];
        return colaboraciones.map(c => this.toDto(c, opciones));
    }
}
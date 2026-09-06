import { ColaboracionDTO } from "../dto/ColaboracionDTO.js";

export class ColaboracionMapper {
    static toDto(colaboracion) {
        if (!colaboracion) return null;
        return new ColaboracionDTO(colaboracion);
    }

    static toDtoList(colaboraciones) {
        if (!colaboraciones) return [];
        return colaboraciones.map(c => this.toDto(c));
    }
}
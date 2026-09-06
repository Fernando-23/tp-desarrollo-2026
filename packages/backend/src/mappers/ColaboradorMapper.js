import { ColaboradorDTO } from "../dto/ColaboradorDTO.js";

export class ColaboradorMapper {
    static toDto(colaborador) {
        if (!colaborador) return null;
        return new ColaboradorDTO(colaborador);
    }

    static toDtoList(colaboradores) {
        if (!colaboradores) return [];
        return colaboradores.map(c => this.toDto(c));
    }
}
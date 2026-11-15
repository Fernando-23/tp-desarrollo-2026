import { ColaboradorDTO } from "../dto/ColaboradorDTO.js";
import { ColaboradorCompatibleDTO } from "../dto/ColaboradorCompatibleDTO.js";

export class ColaboradorMapper {
    static toCompatiblesDtoList(resultados) {
        return resultados.map(({ persona, coincidencia }) => new ColaboradorCompatibleDTO(persona, coincidencia));
    }

    static toDto(colaborador) {
        if (!colaborador) return null;
        return new ColaboradorDTO(colaborador);
    }

    static toDtoList(colaboradores) {
        if (!colaboradores) return [];
        return colaboradores.map(c => this.toDto(c));
    }
}

import { MedioDeContactoDTO } from "../dto/MedioDeContactoDTO.js";

export class MedioDeContactoMapper {
    static toDto(medio) {
        if (!medio) return null;
        return new MedioDeContactoDTO(medio);
    }

    static toDtoList(medios) {
        if (!medios) return [];
        return medios.map(medio => this.toDto(medio));
    }
}

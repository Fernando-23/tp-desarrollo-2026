import { ColectivoDTO } from "../dto/ColectivoDTO.js";

export class ColectivoMapper {
    
    static toDto(colectivo) {
        if (!colectivo) return null;
        return new ColectivoDTO(colectivo);
    }

    //de momento no devuelvo lista
}
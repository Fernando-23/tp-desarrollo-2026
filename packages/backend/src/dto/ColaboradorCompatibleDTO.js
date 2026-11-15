import { ColaboradorDTO } from "./ColaboradorDTO.js";

export class ColaboradorCompatibleDTO extends ColaboradorDTO {
    constructor(persona, coincidencia) {
        super(persona);
        const habilidades = lista => lista.map(({ codigo, titulo }) => ({ codigo, titulo }));
        this.coincidencia = {
            nivel: coincidencia.nivel,
            cantidadRequeridas: coincidencia.cantidadRequeridas,
            cantidadCoincidentes: coincidencia.cantidadCoincidentes,
            habilidadesFaltantes: habilidades(coincidencia.habilidadesFaltantes),
            habilidadesCoincidentes: habilidades(coincidencia.habilidadesCoincidentes),
            habilidadesOpcionalesCoincidentes: habilidades(coincidencia.habilidadesOpcionalesCoincidentes),
            cantidadOpcionalesCoincidentes: coincidencia.cantidadOpcionalesCoincidentes,
        };
    }
}

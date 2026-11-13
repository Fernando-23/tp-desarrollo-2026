import { ProyectoDTO } from "./ProyectoDTO.js";

export class ProyectoCompatibleDTO extends ProyectoDTO {
    constructor(proyecto, coincidencias, perfilesCoincidentes) {
        super(proyecto);
        if (perfilesCoincidentes) this.perfilesCoincidentes = perfilesCoincidentes;
        const porPerfil = new Map(coincidencias.map(({ perfilId, coincidencia }) => [perfilId, coincidencia]));
        this.perfiles = this.perfiles.map(perfil => {
            const coincidencia = porPerfil.get(perfil.id);
            return {
                ...perfil,
                coincidencia: coincidencia ? {
                    nivel: coincidencia.nivel,
                    cantidadRequeridas: coincidencia.cantidadRequeridas,
                    cantidadCoincidentes: coincidencia.cantidadCoincidentes,
                    habilidadesFaltantes: coincidencia.habilidadesFaltantes.map(({ codigo, titulo }) => ({ codigo, titulo })),
                } : null,
            };
        });
    }
}

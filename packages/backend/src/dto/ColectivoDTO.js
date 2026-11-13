import {ProyectoMapper} from "../mappers/ProyectoMapper.js";

export class ColectivoDTO {
    constructor(colectivo) {
        this.id = colectivo.id;
        this.nombre = colectivo.nombre;
        this.descripcion = colectivo.descripcion;
        this.tipo = colectivo.tipo;
        this.pais = colectivo.pais?.nombre ?? null;
        this.provincia = colectivo.provincia?.nombre ?? null;
        this.ciudad = colectivo.ciudad;
        this.redesSociales = colectivo.redesSociales ?? [];
        this.proyectos = colectivo.proyectos
            .map(proyecto => ProyectoMapper.toDto(proyecto));
    }
}
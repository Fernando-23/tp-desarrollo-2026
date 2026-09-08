import { TipoColectivo } from "../domain/TipoColectivo.js";

//nomas para testear
const TIPOS_INICIALES = ["FUNDACION","ASOCIACION_BARRIAL","ONG","ASAMBLEA"];

export class TipoColectivoRepository{
    constructor(){
        this.tipos = TIPOS_INICIALES.map(nombre => new TipoColectivo({ nombre }));
    }

    async findByNombre(nombre) {
        return this.tipos.find(t => t.nombre === nombre) ?? null;
    }

    async findAll() {
        return [...this.tipos];
    }

    // TODO: agregar method para agregar nuevos.
}
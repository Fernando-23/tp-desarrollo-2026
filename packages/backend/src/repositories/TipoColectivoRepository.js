import { Dataloader } from "./Dataloader.js";

export class TipoColectivoRepository{
    constructor(){
        this.tipos = Dataloader.cargarTiposIniciales();
    }

    async findByNombre(nombre) {
        return this.tipos.find(t => t.nombre === nombre) ?? null;
    }

    async findAll() {
        return [...this.tipos];
    }

    // TODO: agregar method para agregar nuevos.
}
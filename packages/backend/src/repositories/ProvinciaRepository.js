import { Dataloader } from "./Dataloader.js";

export class ProvinciaRepository{
    constructor(){
        this.provincias = Dataloader.cargarProvincias();
    }

    async findByNombre(nombreNormalizado) {
        return this.provincias.find(p => p.nombre === nombreNormalizado) ?? null;
    }
}
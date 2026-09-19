import { Dataloader } from "./Dataloader.js";

export class PaisRepository{
    constructor(){
        this.paises = Dataloader.cargarPaises();
    }

    async findByNombre(nombreNormalizado) {
        return this.paises.find(p => p.nombre === nombreNormalizado)?? null;
    }
}
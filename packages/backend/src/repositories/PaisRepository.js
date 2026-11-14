import { PaisModel } from "../models/PaisModel.js";
import { Pais } from "../domain/Pais.js";
import { asegurarRegistroCatalogo } from "./asegurarRegistroCatalogo.js";

export class PaisRepository {

    constructor(model = PaisModel) {
        this.model = model;
    }

    async save(pais) {
        await this.model.updateOne(
            { _id: pais.id },
            { $set: { nombre: pais.nombre } },
            { upsert: true }
        );
        return pais;
    }

    async findByNombre(nombreNormalizado) {
        const doc = await this.model.findOne({ nombre: nombreNormalizado }).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async asegurar(pais) {
        return asegurarRegistroCatalogo(this.model, { nombre: pais.nombre }, { _id: pais.id, nombre: pais.nombre });
    }

    _aDominio(doc) {
        return new Pais({ id: doc._id, nombre: doc.nombre });
    }
}

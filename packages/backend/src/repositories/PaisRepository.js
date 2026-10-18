import { PaisModel } from "../models/PaisModel.js";
import { Pais } from "../domain/Pais.js";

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

    _aDominio(doc) {
        return new Pais({ id: doc._id, nombre: doc.nombre });
    }
}
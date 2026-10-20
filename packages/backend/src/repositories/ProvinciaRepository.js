import { ProvinciaModel } from "../models/ProvinciaModel.js";
import { Provincia } from "../domain/Provincia.js";

export class ProvinciaRepository {

    constructor(model = ProvinciaModel) {
        this.model = model;
    }

    async save(provincia) {
        await this.model.updateOne(
            { _id: provincia.id },
            { $set: { nombre: provincia.nombre } },
            { upsert: true }
        );
        return provincia;
    }

    async findByNombre(nombreNormalizado) {
        const doc = await this.model.findOne({ nombre: nombreNormalizado }).lean();
        return doc ? this._aDominio(doc) : null;
    }

    _aDominio(doc) {
        return new Provincia({ id: doc._id, nombre: doc.nombre });
    }
}
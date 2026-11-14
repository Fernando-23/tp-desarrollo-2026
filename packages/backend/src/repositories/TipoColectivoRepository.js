import { TipoColectivoModel } from "../models/TipoColectivoModel.js";
import { TipoColectivo } from "../domain/TipoColectivo.js";
import { asegurarRegistroCatalogo } from "./asegurarRegistroCatalogo.js";

export class TipoColectivoRepository {

    constructor(model = TipoColectivoModel) {
        this.model = model;
    }

    async save(tipo) {
        await this.model.updateOne(
            { nombre: tipo.nombre },
            { $set: { nombre: tipo.nombre } },
            { upsert: true }
        );
        return tipo;
    }

    async findByNombre(nombre) {
        const doc = await this.model.findOne({ nombre }).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async asegurar(tipo) {
        return asegurarRegistroCatalogo(this.model, { nombre: tipo.nombre }, { nombre: tipo.nombre });
    }

    async findAll() {
        const docs = await this.model.find().lean();
        return docs.map(doc => this._aDominio(doc));
    }

    _aDominio(doc) {
        return new TipoColectivo({ nombre: doc.nombre });
    }
}

import { HabilidadModel } from "../models/HabilidadModel.js";
import { Habilidad } from "../domain/Habilidad.js";
import { asegurarRegistroCatalogo } from "./asegurarRegistroCatalogo.js";

export class HabilidadRepository {

    constructor(model = HabilidadModel) {
        this.model = model;
    }

    async agregarHabilidad(habilidad) {
        await this.model.create(this._aDocumento(habilidad));
        return habilidad;
    }

    async asegurar(habilidad) {
        return asegurarRegistroCatalogo(this.model, { codigo: habilidad.codigo }, this._aDocumento(habilidad));
    }

    async obtenerTodas() {
        const docs = await this.model.find().lean();
        return docs.map(doc => this._aDominio(doc));
    }

    async buscarPorCodigo(codigo) {
        const doc = await this.model.findOne({ codigo }).lean();
        return doc ? this._aDominio(doc) : null;
    }

    _aDocumento(habilidad) {
        return {
            _id: habilidad.id,
            titulo: habilidad.titulo,
            codigo: habilidad.codigo,
            descripcion: habilidad.descripcion,
        };
    }

    _aDominio(doc) {
        return new Habilidad({
            id: doc._id,
            titulo: doc.titulo,
            codigo: doc.codigo,
            descripcion: doc.descripcion,
        });
    }
}

import { ColectivoModel } from "../models/ColectivoModel.js";
import { Colectivo } from "../domain/Colectivo.js";
import { TipoColectivo } from "../domain/TipoColectivo.js";
import { Pais } from "../domain/Pais.js";
import { Provincia } from "../domain/Provincia.js";

export class ColectivoRepository {

    constructor(model = ColectivoModel){
        this.model = model
    }

    async save(colectivo) {
        const { _id, ...campos } = this._aDocumento(colectivo);
        await this.model.updateOne(
            { _id },
            { $set: campos },
            { upsert: true }
        );
        return colectivo;
    }

    async findById(id) {
        const doc = await this.model.findById(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async findIdsByNombre(regex) {
        const docs = await this.model.find({ nombre: regex }).select('_id').lean();
        return docs.map(doc => doc._id);
    }

    async delete(id) {
        await this.model.deleteOne({ _id: id });
    }

    async actualizarDatosGenerales(id, cambios) {
        const resultado = await this.model.updateOne(
            { _id: id }, { $set: cambios }, { runValidators: true }
        );
        return resultado.matchedCount > 0;
    }

    _aDocumento(colectivo) {
        return {
            _id: colectivo.id,
            nombre: colectivo.nombre,
            descripcion: colectivo.descripcion,
            tipo: colectivo.tipo.nombre,
            pais: colectivo.pais?.nombre ?? null,
            provincia: colectivo.provincia?.nombre ?? null,
            ciudad: colectivo.ciudad,
            redesSociales: colectivo.redesSociales,
        };
    }

    _aDominio(doc) {
        return new Colectivo({
            id: doc._id,
            nombre: doc.nombre,
            descripcion: doc.descripcion,
            tipo: new TipoColectivo({ nombre: doc.tipo }),
            pais: doc.pais ? new Pais({ nombre: doc.pais }) : null,
            provincia: doc.provincia ? new Provincia({ nombre: doc.provincia }) : null,
            ciudad: doc.ciudad,
            redesSociales: doc.redesSociales ?? [],
        });
    }
}

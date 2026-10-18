import { ColaboracionModel } from "../models/ColaboracionModel.js";
import { Colaboracion } from "../domain/Colaboracion.js";
import { ColaboradorNotFoundError } from "../domain/errors/ColaboradorErrors.js";
import { ProyectoNotFoundError } from "../domain/errors/ProyectoErrors.js";

export class ColaboracionRepository {

    constructor(colaboradorRepository, proyectoRepository, model = ColaboracionModel) {
        this.colaboradorRepository = colaboradorRepository;
        this.proyectoRepository = proyectoRepository;
        this.model = model;
    }

    async save(colaboracion) {
        const { _id, ...campos } = this._aDocumento(colaboracion);
        await this.model.updateOne(
            { _id },
            { $set: campos },
            { upsert: true });
        return colaboracion;
    }

    async findById(id) {
        const doc = await this.model.findById(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async findAll() {
        const docs = await this.model.find().lean();
        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }

    async findByColaboradorId(colaboradorId) {
        const docs = await this.model.find({ personaColaboradoraId: colaboradorId }).lean();
        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }

    async delete(id) {
        const doc = await this.model.findByIdAndDelete(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    _aDocumento(colaboracion) {
        return {
            _id: colaboracion.id,
            personaColaboradoraId: colaboracion.personaColaboradora.id,
            proyectoId: colaboracion.proyecto.id,
            fechaInscripcion: colaboracion.fechaInscripcion,
            esAnonima: colaboracion.esAnonima,
        };
    }

    async _aDominio(doc) {
        const [personaColaboradora, proyecto] = await Promise.all([
            this.colaboradorRepository.findById(doc.personaColaboradoraId),
            this.proyectoRepository.findById(doc.proyectoId),
        ]);

        if (!personaColaboradora) throw new ColaboradorNotFoundError(doc.personaColaboradoraId);
        if (!proyecto) throw new ProyectoNotFoundError(doc.proyectoId);

        return new Colaboracion({
            id: doc._id,
            personaColaboradora,
            proyecto,
            fechaInscripcion: doc.fechaInscripcion,
            esAnonima: doc.esAnonima,
        });
    }
}
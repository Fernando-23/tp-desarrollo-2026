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
        await this.model.updateOne({ _id }, { $set: campos }, { upsert: true });
        return colaboracion;
    }

    async findById(id) {
        const doc = await this.model.findById(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async findAll() {
        const docs = await this.model.find().lean();
        return Promise.all(docs.map(d => this._aDominio(d)));
    }

    async findByColaboradorId(colaboradorId) {
        const docs = await this.model.find(this._filtroPorColaborador(colaboradorId)).lean();
        return Promise.all(docs.map(d => this._aDominio(d)));
    }

    async findByProyectoId(proyectoId) {
        const docs = await this.model.find({ proyectoId }).lean();
        return Promise.all(docs.map(d => this._aDominio(d)));
    }

    async delete(id) {
        const doc = await this.model.findByIdAndDelete(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    _filtroPorColaborador(colaboradorId) {
        // Compatibilidad de lectura con documentos creados por la otra rama.
        return { $or: [
            { personaColaboradoraId: colaboradorId },
            { personaColaboradoraId: { $exists: false }, personaId: colaboradorId },
        ] };
    }

    _aResumen(d) {
        return {
            id: d._id,
            fechaInscripcion: d.fechaInscripcion,
            esAnonima: d.esAnonima,
            personaColaboradora: d.personaColaboradoraId ?? d.personaId,
            proyecto: d.proyectoId,
        };
    }

    async findResumenById(id) {
        const doc = await this.model.findById(id).lean();
        return doc ? this._aResumen(doc) : null;
    }

    async findResumenAll() {
        const docs = await this.model.find().lean();
        return docs.map(d => this._aResumen(d));
    }

    async findResumenByColaboradorId(colaboradorId) {
        const docs = await this.model.find(this._filtroPorColaborador(colaboradorId)).lean();
        return docs.map(d => this._aResumen(d));
    }

    async findResumenByProyectoIds(proyectoIds) {
        const docs = await this.model.find({ proyectoId: { $in: proyectoIds } }).lean();
        return docs.map(d => this._aResumen(d));
    }

    _aDocumento(c) {
        return {
            _id: c.id,
            personaColaboradoraId: c.personaColaboradora.id,
            proyectoId: c.proyecto.id,
            fechaInscripcion: c.fechaInscripcion,
            esAnonima: c.esAnonima,
        };
    }

    async _aDominio(doc) {
        const personaId = doc.personaColaboradoraId ?? doc.personaId;
        const [personaColaboradora, proyecto] = await Promise.all([
            this.colaboradorRepository.findById(personaId),
            this.proyectoRepository.findById(doc.proyectoId),
        ]);
        if (!personaColaboradora) throw new ColaboradorNotFoundError(personaId);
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

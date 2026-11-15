import { ProyectoModel } from "../models/ProyectoModel.js";
import { Proyecto } from "../domain/Proyecto.js";
import { Perfil } from "../domain/Perfil.js";
import { Hito } from "../domain/Hito.js";
import { EstadoProyecto } from "../domain/enums/EstadoProyecto.js";
import { HabilidadNotFoundError } from "../domain/errors/HabilidadErrors.js";
import { ColectivoNotFoundError } from "../domain/errors/ColectivoErrors.js";
import { ConflictError } from "../domain/errors/ConflictError.js";


export class ProyectoRepository {

    constructor(colectivoRepository, habilidadRepository, model = ProyectoModel) {
        this.colectivoRepository = colectivoRepository;
        this.habilidadRepository = habilidadRepository;
        this.model = model;
    }


    async save(proyecto) {
        const { _id, ...campos } = this._aDocumento(proyecto);
        try {
            await this.model.updateOne(
                { _id, versionHitos: proyecto.versionHitos === 0 ? { $in: [0, null] } : proyecto.versionHitos },
                { $set: campos },
                { upsert: true });
        } catch (error) {
            if (error.code === 11000) throw new ConflictError("Los hitos del proyecto cambiaron. Recargá el proyecto antes de guardar");
            throw error;
        }
        return proyecto;
    }

    async actualizarHitos(id, versionHitos, hitos) {
        const resultado = await this.model.updateOne(
            { _id: id, versionHitos: versionHitos === 0 ? { $in: [0, null] } : versionHitos },
            { $set: { hitos: hitos.map(hito => this._hitoADocumento(hito)), versionHitos: versionHitos + 1 } },
            { runValidators: true },
        );
        return resultado.matchedCount > 0;
    }

    async findById(id) {
        const doc = await this.model.findById(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async actualizarDatosGenerales(id, cambios) {
        const resultado = await this.model.updateOne({ _id: id }, { $set: cambios });
        return resultado.matchedCount > 0;
    }

    async findAll() {
        const docs = await this.model.find().lean();
        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }

    async findByColectivoId(colectivoId) {
        const docs = await this.model.find({ colectivoId }).lean();
        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }
  
    async findByInput (query, { colectivoId } = {}) {
        const texto = String(query ?? "").trim();
        if (!texto) return [];

        const filtroTexto = await this._filtroTexto(texto);
        const docs = await this.model.find({
            ...(colectivoId ? { colectivoId } : {}),
            ...filtroTexto,
        }).lean();

        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }

    async _filtroTexto(query) {
        const texto = String(query ?? "").trim();
        if (!texto) return {};
        const escapado = texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escapado, "i");
        const colectivos = await this.colectivoRepository.findIdsByNombre(regex);

        return {
            $or: [
              { titulo: regex },
              { descripcion: regex },
              { colectivoId: { $in: colectivos } },
              { "perfiles.habilidadesRequeridas": regex },
              { "perfiles.habilidadesOpcionales": regex },
            ],
        };
    }


    _aDocumento(proyecto) {
        return {
            _id: proyecto.id,
            titulo: proyecto.titulo,
            descripcion: proyecto.descripcion,
            estado: proyecto.estado,
            fechaAlta: proyecto.fechaAlta,
            fechaLimite: proyecto.fechaLimite,
            fechaCierre: proyecto.fechaCierre,
            busquedaAbierta: proyecto.busquedaAbierta,
            busquedaAbiertaHasta: proyecto.busquedaAbiertaHasta,
            enlaceSistemaEnFuncionamiento: proyecto.enlaceSistemaEnFuncionamiento,
            enlaceCodigoFuente: proyecto.enlaceCodigoFuente,
            colectivoId: proyecto.colectivo.id,
            perfiles: proyecto.perfiles.map(perfil => this._perfilADocumento(perfil)),
            hitos: proyecto.hitos.map(hito => this._hitoADocumento(hito)),
            versionHitos: proyecto.versionHitos,
        };
    }

    _perfilADocumento(perfil) {
        return {
            _id: perfil.id,
            busquedaAbierta: perfil.busquedaAbierta,
            nombre: perfil.nombre,
            descripcion: perfil.descripcion,
            unidadCompromiso: perfil.unidadCompromiso,
            cantidadHoras: perfil.cantidadHoras,
            limiteColaboraciones: perfil.limiteColaboraciones,
            modalidadesColaboracion: perfil.modalidadesColaboracion,
            habilidadesRequeridas: perfil.habilidadesRequeridas.map(h => h.codigo),
            habilidadesOpcionales: perfil.habilidadesOpcionales.map(h => h.codigo),
        };
    }

    _hitoADocumento(hito) {
        return {
            _id: hito.id,
            fecha: hito.fecha,
            porcentajeConcrecion: hito.porcentajeConcrecion,
            descripcion: hito.descripcion,
        };
    }

    async _aDominio(doc) {
        const colectivo = await this.colectivoRepository.findById(doc.colectivoId);
        if (!colectivo) throw new ColectivoNotFoundError(doc.colectivoId);

        const proyecto = Proyecto.reconstruir({
            id: doc._id,
            titulo: doc.titulo,
            descripcion: doc.descripcion,
            colectivo: colectivo,
            estado: doc.estado,
            fechaAlta: doc.fechaAlta,
            fechaLimite: doc.fechaLimite,
            fechaCierre: doc.fechaCierre,
            versionHitos: doc.versionHitos ?? 0,
            // Proyectos guardados antes de existir la búsqueda no tienen estos campos (lean() no aplica defaults):
            // se leen con los mismos valores por defecto que usa el dominio al crear.
            busquedaAbierta: doc.busquedaAbierta ?? true,
            busquedaAbiertaHasta: doc.busquedaAbiertaHasta ?? null,
            enlaceSistemaEnFuncionamiento: doc.enlaceSistemaEnFuncionamiento ?? null,
            enlaceCodigoFuente: doc.enlaceCodigoFuente ?? null,
        });

        for (const perfil of doc.perfiles) {
            proyecto.agregarPerfil(new Perfil({
                id: perfil._id,
                busquedaAbierta: perfil.busquedaAbierta ?? true,
                nombre: perfil.nombre,
                descripcion: perfil.descripcion,
                unidadCompromiso: perfil.unidadCompromiso,
                cantidadHoras: perfil.cantidadHoras,
                limiteColaboraciones: perfil.limiteColaboraciones,
                modalidadesColaboracion: perfil.modalidadesColaboracion,
                habilidadesRequeridas: await this._resolverHabilidades(perfil.habilidadesRequeridas),
                habilidadesOpcionales: await this._resolverHabilidades(perfil.habilidadesOpcionales),
                proyecto: proyecto,
            }));
        }

        for (const hito of doc.hitos ?? []) {
            proyecto.agregarHito(new Hito({
                id: hito._id,
                fecha: hito.fecha,
                porcentajeConcrecion: hito.porcentajeConcrecion,
                descripcion: hito.descripcion,
                proyecto,
            }));
        }

        return proyecto;
    }

    async _resolverHabilidades(codigos) {
        return Promise.all(codigos.map(async (codigo) => {
            const habilidad = await this.habilidadRepository.buscarPorCodigo(codigo);
            if (!habilidad) throw new HabilidadNotFoundError(codigo);
            return habilidad;
        }));
    }

    async _consultaFiltrada({ q, habilidades = [], modalidad, abiertos = false } = {}, codigosColaborador) {
        const condiciones = [];
        if (q?.trim()) condiciones.push(await this._filtroTexto(q));
        if (abiertos || codigosColaborador) condiciones.push({ estado: EstadoProyecto.PUBLICADO });
        if (abiertos) {
            condiciones.push({ busquedaAbierta: { $ne: false } });
            condiciones.push({ $or: [{ busquedaAbiertaHasta: null }, { busquedaAbiertaHasta: { $gt: new Date() } }] });
        }
        
        const condicionesPerfil = [];
        if (abiertos) condicionesPerfil.push({ busquedaAbierta: { $ne: false } });
        if (habilidades.length) condicionesPerfil.push({ habilidadesRequeridas: { $in: habilidades } });
        if (codigosColaborador) condicionesPerfil.push({ habilidadesRequeridas: { $in: codigosColaborador } });
        if (modalidad) condicionesPerfil.push({ modalidadesColaboracion: modalidad });
        if (condicionesPerfil.length) condiciones.push({ perfiles: { $elemMatch: { $and: condicionesPerfil } } });
        return condiciones.length ? { $and: condiciones } : {};
    }

    // El desempate por _id deja un orden total: sin él, skip/limit puede repetir o saltear proyectos entre páginas.
    _orden(orden = "recientes") {
        return { fechaAlta: orden === "antiguos" ? 1 : -1, _id: 1 };
    }

    async findFiltrados(filtros = {}, codigosColaborador) {
        if (codigosColaborador && codigosColaborador.length === 0) return [];
        const docs = await this.model.find(await this._consultaFiltrada(filtros, codigosColaborador))
            .sort(this._orden(filtros.orden)).lean();
        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }

    async findFiltradosPaginados(filtros = {}, codigosColaborador, { pagina, limite }) {
        if (codigosColaborador && codigosColaborador.length === 0) return { proyectos: [], total: 0 };
        const consulta = await this._consultaFiltrada(filtros, codigosColaborador);
        const [docs, total] = await Promise.all([
            this.model.find(consulta).sort(this._orden(filtros.orden)).skip((pagina - 1) * limite).limit(limite).lean(),
            this.model.countDocuments(consulta),
        ]);
        return { proyectos: await Promise.all(docs.map(doc => this._aDominio(doc))), total };
    }

    async findAbiertosParaHabilidades(codigos, { q, ...filtros } = {}) {
        if (codigos.length === 0) return [];
        if (Object.keys(filtros).length) return this.findFiltrados({ q, ...filtros }, codigos);
        const filtroTexto = await this._filtroTexto(q);
        const docs = await this.model.find({
            ...filtroTexto,
            estado: { $ne: EstadoProyecto.CERRADO },
            perfiles: {
                $elemMatch: {
                    habilidadesRequeridas: { $in: codigos },
                },
            },
        }).lean();

        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }
    
}

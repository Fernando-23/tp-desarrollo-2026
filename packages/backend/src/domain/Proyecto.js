
import {DomainError} from './errors/DomainError.js';
import {HabilidadNoCumpleError} from './errors/HabilidadNoCumpleError.js';
import {ProyectoCerradoError} from './errors/ProyectoCerradoError.js';
import {EstadoProyecto} from './enums/EstadoProyecto.js';
import {UnidadCompromiso} from './enums/UnidadCompromiso.js';
import {ModalidadColaboracion} from './enums/ModalidadColaboracion.js';
import {Colaboracion} from './Colaboracion.js';
import { randomUUID } from "node:crypto";
import { Colectivo } from './Colectivo.js';
import { Hito } from './Hito.js';

export class Proyecto {
  constructor({
    id,
    titulo,
    descripcion,
    unidadCompromiso,
    cantidadHoras,
    modalidadesColaboracion = [],
    colectivo,
    habilidadesRequeridas = [],
    fechaLimite,
  }) {
    if (!titulo) throw new DomainError('El proyecto debe tener un título');
    if (!descripcion) throw new DomainError('El proyecto debe tener una descripción');
    if (!Object.values(UnidadCompromiso).includes(unidadCompromiso)) {
      throw new DomainError(`Unidad de compromiso inválida: ${unidadCompromiso}`);
    }
    if (!Number.isInteger(cantidadHoras) || cantidadHoras <= 0) {
      throw new DomainError('La cantidad de horas debe ser un entero positivo');
    }
    if (
      !Array.isArray(modalidadesColaboracion) ||
      modalidadesColaboracion.length === 0 ||
      modalidadesColaboracion.some((m) => !Object.values(ModalidadColaboracion).includes(m))
    ) {
      throw new DomainError('Debe indicarse al menos una modalidad de colaboración válida');
    }
    if (!colectivo || !(colectivo instanceof (Colectivo))) throw new DomainError('El proyecto debe pertenecer a un colectivo');

    const fechaLimiteInstancia = fechaLimite instanceof Date ? fechaLimite : new Date(fechaLimite);
    if (!fechaLimite || isNaN(fechaLimiteInstancia.getTime())) {
      throw new DomainError('El proyecto debe tener una fecha límite válida');
    }
    if (fechaLimiteInstancia <= new Date()) {
      throw new DomainError('La fecha límite debe ser posterior a la fecha actual');
    }

    this.id = id ?? randomUUID();
    this.titulo = titulo;
    this.descripcion = descripcion;
    this.unidadCompromiso = unidadCompromiso;
    this.cantidadHoras = cantidadHoras;
    this.modalidadesColaboracion = modalidadesColaboracion;
    this.estado = EstadoProyecto.PUBLICADO;
    this.fechaAlta = new Date();
    this.fechaLimite = fechaLimiteInstancia;
    this.fechaCierre = null;
    this.colectivo = colectivo;
    this.habilidadesRequeridas = habilidadesRequeridas;
    this.colaboraciones = [];
    this.logros = []; 
  }

  estaCerrado() {
    return this.estado === EstadoProyecto.CERRADO;
  }

  anotarColaborador(personaColaboradora) {
    if (this.estaCerrado()) {
      throw new ProyectoCerradoError(this.id);
    }

    if (!personaColaboradora.poseeAlgunaHabilidad(this.habilidadesRequeridas)) {
      throw new HabilidadNoCumpleError(this.id);
    }

    const colaboracion = new Colaboracion({ personaColaboradora, proyecto: this, fechaInscripcion: new Date()});

    this._agregarColaboracion(colaboracion);
    personaColaboradora._agregarColaboracion(colaboracion);

    return colaboracion;
  }

  _agregarColaboracion(colaboracion) {
    this.colaboraciones.push(colaboracion);
  }

  cerrar() {
    if (this.estaCerrado()) {
      throw new ProyectoCerradoError(this.id);
    }
    this.estado = EstadoProyecto.CERRADO;
    this.fechaCierre = new Date();
  }

  // NUEVO - Agregar un logro al proyecto
  agregarLogro(logro) {
    if (!(logro instanceof Hito)) {
      throw new DomainError("El logro debe ser un Hito válido");
    }

    if (logro.proyecto.id !== this.id) {
      throw new DomainError(
        "El logro no pertenece a este proyecto"
      );
    }

    const existe = this.logros.some(
      hito => hito.id === logro.id
    );

    if (existe) {
      throw new DomainError(
        "El logro ya está agregado al proyecto"
      );
    }

    this.logros.push(logro);
  }

  // NUEVO - Eliminar un logro del proyecto
  eliminarLogro(logroId) {
    const logro = this.logros.find(
      hito => hito.id === logroId
    );

    if (!logro) {
      throw new DomainError(
        "El logro no pertenece a este proyecto"
      );
    }

    this.logros = this.logros.filter(
      hito => hito.id !== logroId
    );
  }
}

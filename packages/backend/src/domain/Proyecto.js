// domain/Proyecto.js
import {HabilidadNoCumpleError} from './errors/HabilidadNoCumpleError.js';
import {ProyectoCerradoError} from './errors/ProyectoErrors.js';
import {EstadoProyecto} from './enums/EstadoProyecto.js';
import {UnidadCompromiso} from './enums/UnidadCompromiso.js';
import {ModalidadColaboracion} from './enums/ModalidadColaboracion.js';
import {Colaboracion} from './Colaboracion.js';
import { randomUUID } from "node:crypto";
import { Colectivo } from './Colectivo.js';
import { ProyectoFechaLimiteInvalidaError, ProyectoMissingFieldError, ProyectoParamInvalidoError } from './errors/ProyectoErrors.js';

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
    if (!titulo) throw new ProyectoMissingFieldError('título');
    if (!descripcion) throw new ProyectoMissingFieldError('descripción');
    if (!Object.values(UnidadCompromiso).includes(unidadCompromiso)) {
      throw new ProyectoParamInvalidoError(`unidad de compromiso: ${unidadCompromiso}`);
    }
    if (!Number.isInteger(cantidadHoras) || cantidadHoras <= 0) {
      throw new ProyectoParamInvalidoError('cantidad de horas positivo');
    }
    if (
      !Array.isArray(modalidadesColaboracion) ||
      modalidadesColaboracion.length === 0 ||
      modalidadesColaboracion.some((m) => !Object.values(ModalidadColaboracion).includes(m))
    ) {
      throw new ProyectoParamInvalidoError('modalidad de colaboración');
    }
    if (!colectivo || !(colectivo instanceof (Colectivo))) 
      throw new ProyectoMissingFieldError('colectivo');

    const fechaLimiteInstancia = fechaLimite instanceof Date ? fechaLimite : new Date(fechaLimite);
    if (!fechaLimite || isNaN(fechaLimiteInstancia.getTime())) {
      throw new ProyectoMissingFieldError('fecha límite');
    }
    if (fechaLimiteInstancia <= new Date()) {
      throw new ProyectoFechaLimiteInvalidaError();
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
}
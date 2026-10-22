// domain/Proyecto.js
import {DomainError} from './errors/DomainError.js';
import {ProyectoCerradoError,ProyectoFechaLimiteInvalidaError,ProyectoMissingFieldError} from './errors/ProyectoErrors.js';
import {EstadoProyecto} from './enums/EstadoProyecto.js';
import { randomUUID } from "node:crypto";
import { types } from "node:util";
import { Colectivo } from './Colectivo.js';
import { Perfil } from './Perfil.js';
import { Hito } from './Hito.js';
import { Colaboracion } from './Colaboracion.js';
import { HabilidadNoCumpleError } from './errors/HabilidadNoCumpleError.js';
import { PerfilNotFoundError } from '../domain/errors/PerfilErrors.js';

const validarBusqueda = (busquedaAbierta, busquedaAbiertaHasta) => {
  if (typeof busquedaAbierta !== "boolean") throw new DomainError("La búsqueda abierta debe ser un boolean");
  if (busquedaAbiertaHasta === null) return null;

  const fecha = typeof busquedaAbiertaHasta === "string" ? new Date(busquedaAbiertaHasta) : busquedaAbiertaHasta;
  if (!types.isDate(fecha) || Number.isNaN(fecha.getTime())) {
    throw new DomainError("La fecha de fin de búsqueda debe ser válida");
  }
  return fecha;
};

export class Proyecto {
  constructor({
    id,
    titulo,
    descripcion,
    colectivo,
    fechaLimite,
    busquedaAbierta = true,
    busquedaAbiertaHasta = null,
    enlaceSistemaEnFuncionamiento,
    enlaceCodigoFuente,
    perfiles = [],
  }) {
    if (!titulo) throw new ProyectoMissingFieldError('título');
    if (!descripcion) throw new ProyectoMissingFieldError('descripción');
    if (!colectivo || !(colectivo instanceof Colectivo)) throw new ProyectoMissingFieldError('colectivo');
    if (!enlaceSistemaEnFuncionamiento) throw new ProyectoMissingFieldError('enlace del sistema en funcionamiento');
    if (!enlaceCodigoFuente) throw new ProyectoMissingFieldError('enlace del código fuente');

    const fechaLimiteInstancia = fechaLimite instanceof Date ? fechaLimite : new Date(fechaLimite);
    if (!fechaLimite || isNaN(fechaLimiteInstancia.getTime())) {
      throw new ProyectoMissingFieldError('fecha límite');
    }
    if (fechaLimiteInstancia <= new Date()) {
      throw new ProyectoFechaLimiteInvalidaError();
    }

    const fechaFinBusqueda = validarBusqueda(busquedaAbierta, busquedaAbiertaHasta);

    this.id = id ?? randomUUID();
    this.titulo = titulo;
    this.descripcion = descripcion;
    this.estado = EstadoProyecto.PUBLICADO;
    this.fechaAlta = new Date();

    // FechaLimite es lo mismo que BusquedaAbiertaHasta?
    // No tiene funcionalidad, se podria eliminar
    this.fechaLimite = fechaLimiteInstancia;

    this.fechaCierre = null;
    this.busquedaAbierta = busquedaAbierta;

    // Si es NULL es porque no tiene limite de fecha
    this.busquedaAbiertaHasta = fechaFinBusqueda;
    this.enlaceSistemaEnFuncionamiento = enlaceSistemaEnFuncionamiento;
    this.enlaceCodigoFuente = enlaceCodigoFuente;
    this.colectivo = colectivo;
    this.perfiles = perfiles.map(p => (p instanceof Perfil ? p : new Perfil(p)));
    this.colaboraciones = [];
    this.hitos = [];
  }

  estaCerrado() {
    return this.estado === EstadoProyecto.CERRADO;
  }

  estaBusquedaAbierta(ahora = new Date()) {
    return !this.estaCerrado() && this.busquedaAbierta &&
      (this.busquedaAbiertaHasta === null || ahora < this.busquedaAbiertaHasta);
  }
  
  anotarColaborador(personaColaboradora, { esAnonima = false } = {}) {
  if (this.estaCerrado()) {
    throw new ProyectoCerradoError(this.id);
  }

  if (!this.admiteA(personaColaboradora)) {
    throw new HabilidadNoCumpleError();
  }

  const colaboracion = new Colaboracion({
    personaColaboradora,
    proyecto: this,
    esAnonima,
  });

  this._agregarColaboracion(colaboracion);
  personaColaboradora._agregarColaboracion(colaboracion);

  return colaboracion;
}

// Cumple al menos un perfil. Si el proyecto no definió perfiles, no hay requisitos.
admiteA(personaColaboradora) {
  if (this.perfiles.length === 0) return true;
  return this.perfiles.some(perfil => perfil.cumpleRequisitos(personaColaboradora));
}

   _agregarColaboracion(colaboracion) {
        this.colaboraciones.push(colaboracion);
  }
  
  agregarPerfil(nuevoPerfil) {
    if (!(nuevoPerfil instanceof Perfil)) throw new DomainError("El perfil debe ser una instancia de Perfil");

    this.perfiles.push(nuevoPerfil);
  }

  agregarHito (nuevoHito) {
    if (!(nuevoHito instanceof Hito)) throw new DomainError("El hito debe ser una instancia de Hito");

    this.hitos.push(nuevoHito);
  }
  
  
  cerrar() {
    if (this.estaCerrado()) {
      throw new ProyectoCerradoError(this.id);
    }
    this.estado = EstadoProyecto.CERRADO;
    this.fechaCierre = new Date();
  }

  obtenerPerfilPorId(perfilId) {
    const perfil = this.perfiles.find((perfil) => perfil.id === perfilId);
    if (!perfil) throw new PerfilNotFoundError(perfilId);
    return perfil;
  }

  static reconstruir({ id, titulo, descripcion, colectivo, estado, fechaAlta, fechaLimite,
                      fechaCierre, enlaceSistemaEnFuncionamiento, enlaceCodigoFuente,
                      busquedaAbierta, busquedaAbiertaHasta }) {
    const fechaFinBusqueda = validarBusqueda(busquedaAbierta, busquedaAbiertaHasta);
    const proyecto = Object.create(Proyecto.prototype);
    Object.assign(proyecto, {
      id, titulo, descripcion, colectivo, estado, fechaAlta, fechaLimite, fechaCierre,
      enlaceSistemaEnFuncionamiento, enlaceCodigoFuente,
      busquedaAbierta,
      busquedaAbiertaHasta: fechaFinBusqueda,
      perfiles: [],
      colaboraciones: [],
      hitos: [],
    });
    return proyecto;
  }
}

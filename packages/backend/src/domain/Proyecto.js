// domain/Proyecto.js
import {DomainError} from './errors/DomainError.js';
import {ProyectoCerradoError} from './errors/ProyectoCerradoError.js';
import {EstadoProyecto} from './enums/EstadoProyecto.js';
import { randomUUID } from "node:crypto";
import { Colectivo } from './Colectivo.js';
import { Perfil } from './Perfil.js';
import { Hito } from './Hito.js';
import { Colaboracion } from './Colaboracion.js';
import { HabilidadNoCumpleError } from './errors/HabilidadNoCumpleError.js';

export class Proyecto {
  constructor({
    id,
    titulo,
    descripcion,
    colectivo,
    fechaLimite,
    enlaceSistemaEnFuncionamiento,
    enlaceCodigoFuente,
    perfiles = [],
  }) {
    if (!titulo) throw new DomainError('El proyecto debe tener un título');
    if (!descripcion) throw new DomainError('El proyecto debe tener una descripción');
    if (!colectivo || !(colectivo instanceof (Colectivo))) throw new DomainError('El proyecto debe pertenecer a un colectivo');
    if (!enlaceSistemaEnFuncionamiento) throw new DomainError("El proyecto debe tener un enlace de sistema en funcionamiento");
    if (!enlaceCodigoFuente) throw new DomainError("El proyecto debe tener un enlace de código fuente");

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
    this.estado = EstadoProyecto.PUBLICADO;
    this.fechaAlta = new Date();
    this.fechaLimite = fechaLimiteInstancia;
    this.fechaCierre = null;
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
}
// domain/Proyecto.js
import {DomainError} from './errors/DomainError.js';
import {ProyectoCerradoError,ProyectoFechaFinBusquedaInvalidaError,ProyectoFechaLimiteInvalidaError,ProyectoMissingFieldError} from './errors/ProyectoErrors.js';
import {EstadoProyecto} from './enums/EstadoProyecto.js';
import { randomUUID } from "node:crypto";
import { types } from "node:util";
import { Colectivo } from './Colectivo.js';
import { Perfil } from './Perfil.js';
import { Hito } from './Hito.js';
import { PerfilNotFoundError } from '../domain/errors/PerfilErrors.js';
import { ConflictError } from './errors/ConflictError.js';
import { NotFoundError } from './errors/NotFoundError.js';

const validarBusqueda = (busquedaAbierta, busquedaAbiertaHasta) => {
  if (typeof busquedaAbierta !== "boolean") throw new DomainError("La búsqueda abierta debe ser un boolean");
  if (busquedaAbiertaHasta === null) return null;

  const fecha = typeof busquedaAbiertaHasta === "string" ? new Date(busquedaAbiertaHasta) : busquedaAbiertaHasta;
  if (!types.isDate(fecha) || Number.isNaN(fecha.getTime())) {
    throw new DomainError("La fecha de fin de búsqueda debe ser válida");
  }
  return fecha;
};

const validarEnlace = (valor, campo) => {
  if (valor === null) return null;
  const enlace = typeof valor === "string" ? valor.trim() : "";
  try {
    const url = new URL(enlace);
    if (!/^https?:\/\//i.test(enlace) || !["http:", "https:"].includes(url.protocol)) throw new Error();
  } catch {
    throw new DomainError(`El campo ${campo} debe ser una URL HTTP(S) válida`);
  }
  return enlace;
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
    enlaceSistemaEnFuncionamiento = null,
    enlaceCodigoFuente = null,
    perfiles = [],
  }) {
    if (!titulo) throw new ProyectoMissingFieldError('título');
    if (!descripcion) throw new ProyectoMissingFieldError('descripción');
    if (!colectivo || !(colectivo instanceof Colectivo)) throw new ProyectoMissingFieldError('colectivo');

    const fechaLimiteInstancia = fechaLimite instanceof Date ? fechaLimite : new Date(fechaLimite);
    if (!fechaLimite || isNaN(fechaLimiteInstancia.getTime())) {
      throw new ProyectoMissingFieldError('fecha límite');
    }
    if (fechaLimiteInstancia <= new Date()) {
      throw new ProyectoFechaLimiteInvalidaError();
    }

    const fechaFinBusqueda = validarBusqueda(busquedaAbierta, busquedaAbiertaHasta);
    // Solo al crear: un proyecto reconstruido desde la base puede tener la búsqueda ya vencida.
    if (fechaFinBusqueda && fechaFinBusqueda <= new Date()) {
      throw new ProyectoFechaFinBusquedaInvalidaError();
    }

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
    this.enlaceSistemaEnFuncionamiento = validarEnlace(enlaceSistemaEnFuncionamiento, "enlaceSistemaEnFuncionamiento");
    this.enlaceCodigoFuente = validarEnlace(enlaceCodigoFuente, "enlaceCodigoFuente");
    this.colectivo = colectivo;
    this.perfiles = perfiles.map(p => (p instanceof Perfil ? p : new Perfil(p)));
    this.hitos = [];
    this.versionHitos = 0;
  }

  estaCerrado() {
    return this.estado === EstadoProyecto.CERRADO;
  }

  actualizarDatosGenerales(datos) {
    const cambios = {};
    for (const [campo, minimo] of [["titulo", 3], ["descripcion", 10]]) {
      if (datos[campo] === undefined) continue;
      if (typeof datos[campo] !== "string" || datos[campo].trim().length < minimo) {
        throw new DomainError(`El campo ${campo} debe tener al menos ${minimo} caracteres`);
      }
      cambios[campo] = datos[campo].trim();
    }
    for (const campo of ["enlaceCodigoFuente", "enlaceSistemaEnFuncionamiento"]) {
      if (datos[campo] === undefined) continue;
      if (datos[campo] === null) throw new DomainError(`El campo ${campo} debe ser una URL HTTP(S) válida`);
      cambios[campo] = validarEnlace(datos[campo], campo);
    }
    if (!Object.keys(cambios).length) throw new DomainError("Debe indicar al menos un dato del proyecto");
    Object.assign(this, cambios);
    return cambios;
  }

  estaBusquedaAbierta(ahora = new Date()) {
    return !this.estaCerrado() && this.busquedaAbierta &&
      (this.busquedaAbiertaHasta === null || ahora < this.busquedaAbiertaHasta);
  }
  
  agregarPerfil(nuevoPerfil) {
    if (!(nuevoPerfil instanceof Perfil)) throw new DomainError("El perfil debe ser una instancia de Perfil");

    this.perfiles.push(nuevoPerfil);
  }

  agregarHito (nuevoHito) {
    if (!(nuevoHito instanceof Hito)) throw new DomainError("El hito debe ser una instancia de Hito");

    this.hitos.push(nuevoHito);
  }

  obtenerHitosOrdenados() {
    // Hasta su primera edición, los históricos mantienen la presentación por fecha.
    return this.versionHitos > 0 ? [...this.hitos] : [...this.hitos].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  }

  prepararHitos(datos) {
    const existentes = new Map(this.hitos.map(hito => [hito.id, hito]));
    const ids = new Set();
    let anterior = 0;
    return datos.map((dato, index) => {
      if (dato.id && ids.has(dato.id)) throw new ConflictError("Un hito no puede aparecer más de una vez");
      if (dato.id && !existentes.has(dato.id)) throw new NotFoundError("El hito no pertenece a este proyecto o ya fue eliminado");
      if (dato.id) ids.add(dato.id);
      const previo = existentes.get(dato.id);
      const hito = Hito.crear({
        proyecto: this, id: previo?.id, fecha: previo?.fecha ?? new Date(),
        descripcion: dato.descripcion, porcentajeConcrecion: dato.porcentajeConcrecion,
      });
      if (hito.porcentajeConcrecion <= anterior) {
        throw new ConflictError(`El porcentaje del hito ${index + 1} debe ser mayor que el del hito ${index} (${anterior} %). Revisá los porcentajes o el orden`);
      }
      anterior = hito.porcentajeConcrecion;
      return hito;
    });
  }

  obtenerPorcentajeAvance() {
    return this.obtenerHitosOrdenados().at(-1)?.porcentajeConcrecion ?? null;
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
                      fechaCierre, enlaceSistemaEnFuncionamiento = null, enlaceCodigoFuente = null,
                      busquedaAbierta, busquedaAbiertaHasta, versionHitos = 0 }) {
    const fechaFinBusqueda = validarBusqueda(busquedaAbierta, busquedaAbiertaHasta);
    const proyecto = Object.create(Proyecto.prototype);
    Object.assign(proyecto, {
      id, titulo, descripcion, colectivo, estado, fechaAlta, fechaLimite, fechaCierre,
      enlaceSistemaEnFuncionamiento, enlaceCodigoFuente,
      busquedaAbierta,
      busquedaAbiertaHasta: fechaFinBusqueda,
      perfiles: [],
      hitos: [],
      versionHitos,
    });
    return proyecto;
  }
}

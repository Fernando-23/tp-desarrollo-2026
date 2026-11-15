import { randomUUID } from "node:crypto";
import { DomainError } from "./errors/DomainError.js";
import { ModalidadColaboracion } from "./enums/ModalidadColaboracion.js";
import { UnidadCompromiso } from "./enums/UnidadCompromiso.js";
import { Habilidad } from "./Habilidad.js";
import { Proyecto } from "./Proyecto.js";
import { Postulacion } from "./Postulacion.js";
import { EstadoPostulacion } from "./enums/EstadoPostulacion.js";
import { ConflictError } from "./errors/ConflictError.js";

const validarDatos = ({ nombre, descripcion, unidadCompromiso, cantidadHoras, modalidadesColaboracion, habilidadesRequeridas, habilidadesOpcionales, limiteColaboraciones }) => {
  if (!nombre) throw new DomainError("El perfil debe tener un nombre");
  if (!descripcion) throw new DomainError("El perfil debe tener una descripcion");

  if (!Object.values(UnidadCompromiso).includes(unidadCompromiso)) throw new DomainError(`Unidad de compromiso inválida: ${unidadCompromiso}`);

  if (!Array.isArray(modalidadesColaboracion) || modalidadesColaboracion.length === 0 || modalidadesColaboracion.some(m => !Object.values(ModalidadColaboracion).includes(m))) throw new DomainError("Debe indicarse al menos una modalidad de colaboración válida");

  if (!Number.isInteger(cantidadHoras) || cantidadHoras <= 0) throw new DomainError("La cantidad de horas debe ser un entero positivo");

  if (limiteColaboraciones !== null && (!Number.isInteger(limiteColaboraciones) || limiteColaboraciones <= 0)) throw new DomainError("El límite de colaboraciones debe ser un entero positivo o null");

  if (!Array.isArray(habilidadesRequeridas) || habilidadesRequeridas.length === 0) throw new DomainError("El perfil debe tener al menos una habilidad requerida");
  if (!Array.isArray(habilidadesOpcionales)) throw new DomainError("Las habilidades opcionales deben ser una lista");
};

const aHabilidad = h => (h instanceof Habilidad ? h : new Habilidad(h));

export class Perfil {
  constructor({ id, nombre, descripcion, unidadCompromiso, cantidadHoras, modalidadesColaboracion, habilidadesRequeridas = [], habilidadesOpcionales = [], limiteColaboraciones = null, busquedaAbierta = true, proyecto }) {

    validarDatos({ nombre, descripcion, unidadCompromiso, cantidadHoras, modalidadesColaboracion, habilidadesRequeridas, habilidadesOpcionales, limiteColaboraciones });

    if (!(proyecto instanceof Proyecto)) throw new DomainError("El proyecto debe ser una instancia de Proyecto");

    if (typeof busquedaAbierta !== "boolean") throw new DomainError("La búsqueda del perfil debe ser un boolean");

    this.busquedaAbierta = busquedaAbierta;
    this.id = id ?? randomUUID();
    this.nombre = nombre;
    this.descripcion = descripcion;
    this.unidadCompromiso = unidadCompromiso;
    this.cantidadHoras = cantidadHoras;

    // Si es NULL es porque no tiene limite
    this.limiteColaboraciones = limiteColaboraciones;
    this.modalidadesColaboracion = modalidadesColaboracion;
    this.habilidadesRequeridas = habilidadesRequeridas.map(aHabilidad);
    this.habilidadesOpcionales = habilidadesOpcionales.map(aHabilidad);
    this.proyecto = proyecto;
    this.postulaciones = [];
  }

  postular(personaColaboradora, { esAnonima = false } = {}) {
    if (!this.proyecto.estaBusquedaAbierta()) {
      throw new ConflictError("La búsqueda de postulaciones del proyecto no está abierta");
    }

    if (!this.busquedaAbierta) throw new ConflictError("La búsqueda de este perfil está cerrada");

    const postulacion = new Postulacion({ personaColaboradora, perfil: this, esAnonima });
    if (!personaColaboradora.poseeAlgunaHabilidad(this.habilidadesRequeridas)) {
      throw new ConflictError("Para postularte necesitás al menos una de las habilidades requeridas del perfil");
    }

    // Se puede volver a postular solo si la anterior fue rechazada o dada de baja.
    if (this.tienePostulacionActivaDe(personaColaboradora)) {
      throw new ConflictError("Ya tenés una postulación pendiente o aceptada en este perfil");
    }

    this.postulaciones.push(postulacion);
    personaColaboradora._agregarPostulacion(postulacion);
    return postulacion;
  }

  tienePostulacionActivaDe(personaColaboradora) {
    return this.postulaciones.some(postulacion =>
      postulacion.personaColaboradora.id === personaColaboradora.id &&
      [EstadoPostulacion.PENDIENTE, EstadoPostulacion.ACEPTADA].includes(postulacion.estado));
  }

  estaBusquedaAbierta(ahora = new Date()) {
    return this.busquedaAbierta && this.proyecto.estaBusquedaAbierta(ahora);
  }

  tieneCupoDisponible() {
    if (this.limiteColaboraciones === null) return true;
    const aceptadas = this.postulaciones.filter(postulacion => postulacion.estado === EstadoPostulacion.ACEPTADA).length;
    return aceptadas < this.limiteColaboraciones;
  }

  obtenerCuposDisponibles() {
    if (this.limiteColaboraciones === null) return null;
    const aceptadas = this.postulaciones.filter(postulacion => postulacion.estado === EstadoPostulacion.ACEPTADA).length;
    return Math.max(0, this.limiteColaboraciones - aceptadas);
  }

  agregarModalidadColaboracion(nuevaModalidad) {
    if (!Object.values(ModalidadColaboracion).includes(nuevaModalidad)) throw new DomainError("La modalidad de colaboración debe ser un tipo de modalidad válido");

    this.modalidadesColaboracion.push(nuevaModalidad);
  }

  agregarHabilidadRequerida(nuevaHabilidadReq) {
    if (!(nuevaHabilidadReq instanceof Habilidad)) throw new DomainError("La habilidad debe ser una instancia de Habilidad");

    this.habilidadesRequeridas.push(nuevaHabilidadReq);
  }

  agregarHabilidadOpcional(nuevaHabilidadOpc) {
    if (!(nuevaHabilidadOpc instanceof Habilidad)) throw new DomainError("La habilidad debe ser una instancia de Habilidad");

    this.habilidadesOpcionales.push(nuevaHabilidadOpc);
  }

  cumpleRequisitos(personaColaboradora) {
    return personaColaboradora.poseeTodasLasHabilidades(this.habilidadesRequeridas);
  }

  calcularCoincidencia(personaColaboradora) {
    const requeridas = [...new Map(this.habilidadesRequeridas.map(h => [h.codigo, h])).values()];
    const propias = new Set(personaColaboradora.habilidades.map(h => h.codigo));
    const habilidadesFaltantes = requeridas.filter(h => !propias.has(h.codigo));
    const cantidadCoincidentes = requeridas.length - habilidadesFaltantes.length;
    if (cantidadCoincidentes === 0) return null;

    return {
      nivel: habilidadesFaltantes.length === 0 ? "TOTAL" : "PARCIAL",
      cantidadRequeridas: requeridas.length,
      cantidadCoincidentes,
      habilidadesFaltantes,
    };
  }

  evaluarCompatibilidad(personaColaboradora) {
    const coincidencia = this.calcularCoincidencia(personaColaboradora);
    if (!coincidencia) return null;

    const propias = new Set(personaColaboradora.habilidades.map(h => h.codigo));
    const coincidentes = habilidades => [...new Map(habilidades.map(h => [h.codigo, h])).values()]
      .filter(h => propias.has(h.codigo));
    const habilidadesOpcionalesCoincidentes = coincidentes(this.habilidadesOpcionales);
    return {
      ...coincidencia,
      habilidadesCoincidentes: coincidentes(this.habilidadesRequeridas),
      habilidadesOpcionalesCoincidentes,
      cantidadOpcionalesCoincidentes: habilidadesOpcionalesCoincidentes.length,
    };
  }

  actualizar(datos) {
    const nuevos = {
      busquedaAbierta: datos.busquedaAbierta === undefined ? this.busquedaAbierta : datos.busquedaAbierta,
      nombre: datos.nombre ?? this.nombre,
      descripcion: datos.descripcion ?? this.descripcion,
      unidadCompromiso: datos.unidadCompromiso ?? this.unidadCompromiso,
      cantidadHoras: datos.cantidadHoras ?? this.cantidadHoras,
      limiteColaboraciones: datos.limiteColaboraciones === undefined ? this.limiteColaboraciones : datos.limiteColaboraciones,
      modalidadesColaboracion: datos.modalidadesColaboracion ?? this.modalidadesColaboracion,
      habilidadesRequeridas: (datos.habilidadesRequeridas ?? this.habilidadesRequeridas).map(aHabilidad),
      habilidadesOpcionales: (datos.habilidadesOpcionales ?? this.habilidadesOpcionales).map(aHabilidad),
    };

    validarDatos(nuevos);

    if (typeof nuevos.busquedaAbierta !== "boolean") throw new DomainError("La búsqueda del perfil debe ser un boolean");
    const aceptadas = this.postulaciones.filter(p => p.estado === EstadoPostulacion.ACEPTADA).length;
    if (datos.limiteColaboraciones !== undefined && nuevos.limiteColaboraciones !== null && nuevos.limiteColaboraciones < aceptadas) {
      throw new ConflictError(`El límite no puede ser menor que las ${aceptadas} colaboraciones aceptadas`);
    }
    Object.assign(this, nuevos);
  }
}

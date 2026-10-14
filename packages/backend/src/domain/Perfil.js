import { randomUUID } from "node:crypto";
import { DomainError } from "./errors/DomainError";
import { ModalidadColaboracion } from "./enums/ModalidadColaboracion.js";
import { UnidadCompromiso } from "./enums/UnidadCompromiso";
import { Habilidad } from "./Habilidad.js";
import { Proyecto } from "./Proyecto.js";

export class Perfil {
  constructor({ id, nombre, descripcion, unidadCompromiso, cantidadHoras, modalidadesColaboracion, habilidadesRequeridas = [], habilidadesOpcionales = [], proyecto }) {
    if (!Object.values(UnidadCompromiso).includes(unidadCompromiso)) throw new DomainError(`Unidad de compromiso inválida: ${unidadCompromiso}`);

    if (!Array.isArray(modalidadesColaboracion) || modalidadesColaboracion.length === 0 || modalidadesColaboracion.some(m => !Object.values(ModalidadColaboracion).includes(m))) throw new DomainError("Debe indicarse al menos una modalidad de colaboración válida");

    if (!Number.isInteger(cantidadHoras) || cantidadHoras <= 0) throw new DomainError("La cantidad de horas debe ser un entero positivo");

    if (!(proyecto instanceof Proyecto)) throw new DomainError("El proyecto debe ser una instancia de Proyecto");

    this.id = id ?? randomUUID();
    this.nombre = nombre;
    this.descripcion = descripcion;
    this.unidadCompromiso = unidadCompromiso;
    this.cantidadHoras = cantidadHoras;
    this.modalidadesColaboracion = modalidadesColaboracion;
    this.habilidadesRequeridas = habilidadesRequeridas;
    this.habilidadesOpcionales = habilidadesOpcionales;
    this.proyecto = proyecto;
  }

  agregarModalidadColaboracion(nuevaModalidad) {
    if (!Object.values(ModalidadColaboracion).includes(nuevaModalidad)) throw new DomainError("La modalidad de colaboración debe ser un tipo de modalidad válido");

    this.habilidadesRequeridas.push(nuevaModalidad);
  }

  agregarHabilidadRequerida(nuevaHabilidadReq) {
    if (!(nuevaHabilidadReq instanceof Habilidad)) throw new DomainError("La habilidad debe ser una instancia de Habilidad");

    this.habilidadesRequeridas.push(nuevaHabilidadReq);
  }

  agregarHabilidadOpcional(nuevaHabilidadOpc) {
    if (!(nuevaHabilidadOpc instanceof Habilidad)) throw new DomainError("La habilidad debe ser una instancia de Habilidad");

    this.habilidadesOpcionales.push(nuevaHabilidadOpc);
  }
}

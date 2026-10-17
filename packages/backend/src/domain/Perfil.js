import { randomUUID } from "node:crypto";
import { DomainError } from "./errors/DomainError.js"
import { ModalidadColaboracion } from "./enums/ModalidadColaboracion.js";
import { UnidadCompromiso } from "./enums/UnidadCompromiso.js"
import { Habilidad } from "./Habilidad.js";
import { Proyecto } from "./Proyecto.js";

export class Perfil {
  constructor({ id, nombre, descripcion, unidadCompromiso, cantidadHoras, modalidadesColaboracion, habilidadesRequeridas = [], habilidadesOpcionales = [], proyecto }) {
    if (!nombre) throw new DomainError("El perfil debe tener un nombre");
    if (!descripcion) throw new DomainError("El perfil debe tener una descripcion");

    if (!Object.values(UnidadCompromiso).includes(unidadCompromiso)) throw new DomainError(`Unidad de compromiso inválida: ${unidadCompromiso}`);

    if (!Array.isArray(modalidadesColaboracion) || modalidadesColaboracion.length === 0 || modalidadesColaboracion.some(m => !Object.values(ModalidadColaboracion).includes(m))) throw new DomainError("Debe indicarse al menos una modalidad de colaboración válida");

    if (!Number.isInteger(cantidadHoras) || cantidadHoras <= 0) throw new DomainError("La cantidad de horas debe ser un entero positivo");

    if (!Array.isArray(habilidadesRequeridas) || habilidadesRequeridas.length === 0) throw new DomainError("El perfil debe tener al menos una habilidad requerida"); //debe tener al menos una habilidad requerida
    if (!Array.isArray(habilidadesOpcionales)) throw new DomainError("Las habilidades opcionales deben ser una lista"); // este medio q lo deje asi pq despues en un ejemplo no tiene opcionales

    if (!(proyecto instanceof Proyecto)) throw new DomainError("El proyecto debe ser una instancia de Proyecto");

    this.id = id ?? randomUUID();
    this.nombre = nombre;
    this.descripcion = descripcion;
    this.unidadCompromiso = unidadCompromiso;
    this.cantidadHoras = cantidadHoras;
    this.modalidadesColaboracion = modalidadesColaboracion;
    this.habilidadesRequeridas = habilidadesRequeridas.map(h => (h instanceof Habilidad ? h : new Habilidad(h)));
    this.habilidadesOpcionales = habilidadesOpcionales.map(h => (h instanceof Habilidad ? h : new Habilidad(h)));
    this.proyecto = proyecto;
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
  return personaColaboradora.poseeTodasLasHabilidades(this.habilidadesRequeridas)
}
}

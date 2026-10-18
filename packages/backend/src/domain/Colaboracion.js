import { DomainError } from "./errors/DomainError.js";
import { Proyecto } from "./Proyecto.js";
import { PersonaColaboradora } from "./PersonaColaboradora.js";
import { randomUUID } from "node:crypto";

export class Colaboracion {

  constructor({ id, personaColaboradora, proyecto, fechaInscripcion = new Date(), esAnonima= false }) {
    if (!proyecto || !(proyecto instanceof Proyecto)) throw new DomainError("El proyecto debe ser una instancia de Proyecto");

    if (!personaColaboradora || !(personaColaboradora instanceof PersonaColaboradora)) throw new DomainError("La personaColaboradora debe ser una instancia de PersonaColaboradora");

    if (typeof esAnonima !== "boolean") throw new DomainError("El argumento esAnonima debe ser un boolean");

    this.id = id ?? randomUUID();;
    this.personaColaboradora = personaColaboradora;
    this.proyecto = proyecto;
    this.fechaInscripcion = fechaInscripcion;
    this.esAnonima = esAnonima;
  }
}

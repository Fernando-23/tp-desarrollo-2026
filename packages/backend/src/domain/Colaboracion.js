import { DomainError } from "./errors/DomainError.js";
import { Proyecto } from "./Proyecto.js";
import { PersonaColaboradora } from "./PersonaColaboradora.js";

export class Colaboracion {
  constructor({ id, personaColaboradora, proyecto, fechaInscripcion = new Date(), esAnonima }) {
    if (!proyecto || !(proyecto instanceof Proyecto)) throw new DomainError("El proyecto debe ser una instancia de Proyecto");

    if (!personaColaboradora || !(personaColaboradora instanceof PersonaColaboradora)) throw new DomainError("La personaColaboradora debe ser una instancia de PersonaColaboradora");

    this.id = id;
    this.personaColaboradora = personaColaboradora;
    this.proyecto = proyecto;
    this.fechaInscripcion = fechaInscripcion;
    this.esAnonima = esAnonima;
  }
}

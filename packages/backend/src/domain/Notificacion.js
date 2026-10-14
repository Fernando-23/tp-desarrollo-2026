import { randomUUID } from "node:crypto";
import { MedioDeContacto } from "./MedioDeContacto";
import { DomainError } from "./errors/DomainError";
import { Colectivo } from "./Colectivo";
import { PersonaColaboradora } from "./PersonaColaboradora";
import { Perfil } from "./Perfil";

export class Notificacion {
  constructor({ id, fecha = new Date(), contenido, colectivo, personaColaboradora, perfil, mediosExternosUtilizados = [] }) {
    if (!contenido) throw new DomainError("La notifación debe tener un contenido");
    if (!(colectivo instanceof Colectivo)) throw new DomainError("El colectivo debe ser una instancia de Colectivo");
    if (!(personaColaboradora instanceof PersonaColaboradora)) throw new DomainError("La personaColaboradora debe ser una instancia de PersonaColaboradora");
    if (!(perfil instanceof Perfil)) throw new DomainError("El perfil debe ser una instancia de Perfil");

    this.id = id ?? randomUUID();
    this.fecha = fecha;
    this.contenido = contenido;
    this.colectivo = colectivo;
    this.personaColaboradora = personaColaboradora;
    this.perfil = perfil;
    this.mediosExternosUtilizados = mediosExternosUtilizados;
  }

  agregarMedioExternoUtilizado(nuevoMedio) {
    if (!(nuevoMedio instanceof MedioDeContacto)) throw new DomainError("El medioDeContacto debe ser una instancia de MedioDeContacto");

    this.mediosExternosUtilizados.push(nuevoMedio);
  }
}

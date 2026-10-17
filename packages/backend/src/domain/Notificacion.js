import { randomUUID } from "node:crypto";
import { MedioDeContacto } from "./MedioDeContacto.js"
import { DomainError } from "./errors/DomainError.js"
import { Colectivo } from "./Colectivo.js"
import { PersonaColaboradora } from "./PersonaColaboradora.js"
import { Perfil } from "./Perfil.js";

export class Notificacion {
  constructor({ id, fecha = new Date(), contenido, colectivo, personaColaboradora, perfil, mediosExternosUtilizados = [] }) {
    if (typeof contenido !== "string" || !contenido.trim()) throw new DomainError("La notificación debe tener un contenido");
    if (!(colectivo instanceof Colectivo)) throw new DomainError("El colectivo debe ser una instancia de Colectivo");
    if (!(personaColaboradora instanceof PersonaColaboradora)) throw new DomainError("La personaColaboradora debe ser una instancia de PersonaColaboradora");
    if (!(perfil instanceof Perfil)) throw new DomainError("El perfil debe ser una instancia de Perfil");

    this.id = id ?? randomUUID();
    this.fecha = fecha;
    this.contenido = contenido.trim();
    this.colectivo = colectivo;
    this.personaColaboradora = personaColaboradora;
    this.perfil = perfil;
    this.mediosExternosUtilizados = mediosExternosUtilizados.map(m => (m instanceof MedioDeContacto ? m : new MedioDeContacto(m)));
  }

  agregarMedioExternoUtilizado(nuevoMedio) {
    if (!(nuevoMedio instanceof MedioDeContacto)) throw new DomainError("El medioDeContacto debe ser una instancia de MedioDeContacto");

    this.mediosExternosUtilizados.push(nuevoMedio);
  }
}

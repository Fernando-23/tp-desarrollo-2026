import { TipoMedioContacto } from "./enums/TipoMedioContacto";
import { DomainError } from "./errors/DomainError";
import { randomUUID } from "node:crypto";

export class MedioDeContacto {
  constructor({ id, tipo, valor }) {
    if (!valor) throw new DomainError("El medioDeContacto debe tener un valor");
    if (!Object.values(TipoMedioContacto).includes(tipo)) throw new DomainError("El medioDeContacto debe tener un tipo válido");

    this.id = id ?? randomUUID();
    this.tipo = tipo;
    this.valor = valor;
  }
}

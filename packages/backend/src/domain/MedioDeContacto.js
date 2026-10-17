import { TipoMedioContacto } from "./enums/TipoMedioContacto.js"
import { DomainError } from "./errors/DomainError.js"
import { randomUUID } from "node:crypto";

export class MedioDeContacto {
  constructor({ id, tipo, valor }) {
    this.id = id ?? randomUUID();
    this.tipo = tipo;
    this.valor = MedioDeContacto.validarValor(tipo, valor);
  }

  static validarValor(tipo, valor) {
    if (!Object.values(TipoMedioContacto).includes(tipo)) throw new DomainError("El medioDeContacto debe tener un tipo válido");
    if (typeof valor !== "string" || !valor.trim()) throw new DomainError("El medioDeContacto debe tener un valor");

    const valorNormalizado = valor.trim();
    if (tipo === TipoMedioContacto.EMAIL) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valorNormalizado)) throw new DomainError("El email debe tener un formato válido");
    } else if (!/^\+[1-9]\d{7,14}$/.test(valorNormalizado)) {
      throw new DomainError("El teléfono debe incluir + y entre 8 y 15 dígitos, con código de país");
    }

    return valorNormalizado;
  }
}

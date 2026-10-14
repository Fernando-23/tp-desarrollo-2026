import { DomainError } from "./errors/DomainError.js";
import { TipoCuenta } from "./enums/TipoCuenta.js";

export class Cuenta {
  constructor({ nombreUsuario, tipo }) {
    if (!nombreUsuario) throw new DomainError("La cuenta debe tener un nombre de usuario");
    if (!Object.values(TipoCuenta).includes(tipo)) {
      throw new DomainError(`Tipo de cuenta invalido: ${tipo}`);
    }
    this.nombreUsuario = nombreUsuario;
    this.tipo = tipo;
  }
}

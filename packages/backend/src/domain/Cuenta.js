import { CuentaMissingFieldError, CuentaParamInvalidoError } from './errors/ColaboradorErrors.js';
import {TipoCuenta} from './enums/TipoCuenta.js';

export class Cuenta {
  constructor({ nombreUsuario, tipo }) {
    if (!nombreUsuario) throw new CuentaMissingFieldError('nombreUsuario');
    if (!Object.values(TipoCuenta).includes(tipo)) {
      throw new CuentaParamInvalidoError(`tipo: ${tipo}`);
    }
    this.nombreUsuario = nombreUsuario;
    this.tipo = tipo;
  }
}

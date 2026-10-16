import { TipoColectivoMissingFieldError } from './errors/ColectivoErrors.js';

export class TipoColectivo {
  constructor({ nombre }) {
    if (!nombre) throw new TipoColectivoMissingFieldError('nombre');
    this.nombre = nombre;
  }
}

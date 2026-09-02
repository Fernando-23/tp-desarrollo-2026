import {DomainError} from './DomainError.js';

export class HabilidadNoCumpleError extends DomainError {
  constructor(proyectoId) {
    super(`La persona colaboradora no posee ninguna habilidad requerida por el proyecto ${proyectoId}`);
  }
}

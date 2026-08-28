import {DomainError} from './DomainError';

export class HabilidadNoCumpleError extends DomainError {
  constructor(proyectoId) {
    super(`La persona colaboradora no posee ninguna habilidad requerida por el proyecto ${proyectoId}`);
  }
}

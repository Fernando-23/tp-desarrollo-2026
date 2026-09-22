import {ConflictError} from './ConflictError.js';

export class HabilidadNoCumpleError extends ConflictError {
  constructor() {
    super('El colaborador no cumple con las habilidades requeridas para participar en este proyecto.');
  }
}

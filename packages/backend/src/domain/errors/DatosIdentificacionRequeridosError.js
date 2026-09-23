import {DomainError} from './DomainError.js';

export class DatosIdentificacionRequeridosError extends DomainError {
  constructor() {
    super('La persona colaboradora debe indicar al menos: nombre de fantasia, una cuenta (GitHub/GitLab), o nombre y apellido');
  }
}

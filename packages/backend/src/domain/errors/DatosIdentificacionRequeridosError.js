const DomainError = require('./DomainError');

class DatosIdentificacionRequeridosError extends DomainError {
  constructor() {
    super('La persona colaboradora debe indicar al menos: nombre de fantasia, una cuenta (GitHub/GitLab), o nombre y apellido');
  }
}

module.exports = DatosIdentificacionRequeridosError;
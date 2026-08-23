const DomainError = require('./DomainError');

class ProyectoCerradoError extends DomainError {
  constructor(proyectoId) {
    super(`El proyecto ${proyectoId} está cerrado y no admite nuevas colaboraciones`);
  }
}

module.exports = ProyectoCerradoError;
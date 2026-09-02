const DomainError = require('./DomainError');

class HabilidadNoCumpleError extends DomainError {
  constructor(proyectoId) {
    super(`La persona colaboradora no posee ninguna habilidad requerida por el proyecto ${proyectoId}`);
  }
}

module.exports = HabilidadNoCumpleError;
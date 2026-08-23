const DomainError = require('./errors/DomainError');

class Pais {
  constructor({ id, nombre }) {
    if (!nombre) throw new DomainError('El pais debe tener un nombre');
    this.id = id;
    this.nombre = nombre;
  }
}

module.exports = Pais;
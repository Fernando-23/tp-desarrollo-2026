const DomainError = require('./errors/DomainError');

class Colectivo {
  constructor({ id, nombre, descripcion, tipo, pais = null, provincia = null, ciudad = null }) {
    if (!nombre) throw new DomainError('El colectivo debe tener un nombre');
    if (!descripcion) throw new DomainError('El colectivo debe tener una descripcion');
    if (!tipo) throw new DomainError('El colectivo debe tener un tipo');

    this.id = id;
    this.nombre = nombre;
    this.descripcion = descripcion;
    this.tipo = tipo; 
    this.pais = pais; // opcional
    this.provincia = provincia; // opcional
    this.ciudad = ciudad; // opcional
    this.proyectos = [];
  }

  agregarProyecto(proyecto) {
    this.proyectos.push(proyecto);
  }
}

module.exports = Colectivo;
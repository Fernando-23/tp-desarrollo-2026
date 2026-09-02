class Colaboracion {
  constructor({ id, personaColaboradora, proyecto, fechaInscripcion = new Date() }) {
    this.id = id;
    this.personaColaboradora = personaColaboradora;
    this.proyecto = proyecto;
    this.fechaInscripcion = fechaInscripcion;
  }
}

module.exports = Colaboracion;
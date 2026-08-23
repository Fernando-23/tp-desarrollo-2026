// domain/Proyecto.js
const DomainError = require('./errors/DomainError');
const HabilidadNoCumpleError = require('./errors/HabilidadNoCumpleError');
const ProyectoCerradoError = require('./errors/ProyectoCerradoError');
const EstadoProyecto = require('./enums/EstadoProyecto');
const UnidadCompromiso = require('./enums/UnidadCompromiso');
const ModalidadColaboracion = require('./enums/ModalidadColaboracion');
const Colaboracion = require('./Colaboracion');

class Proyecto {
  constructor({
    id,
    titulo,
    descripcion,
    unidadCompromiso,
    cantidadHoras,
    modalidadesColaboracion = [],
    colectivo,
    habilidadesRequeridas = [],
  }) {
    if (!titulo) throw new DomainError('El proyecto debe tener un título');
    if (!descripcion) throw new DomainError('El proyecto debe tener una descripción');
    if (!Object.values(UnidadCompromiso).includes(unidadCompromiso)) {
      throw new DomainError(`Unidad de compromiso inválida: ${unidadCompromiso}`);
    }
    if (!Number.isInteger(cantidadHoras) || cantidadHoras <= 0) {
      throw new DomainError('La cantidad de horas debe ser un entero positivo');
    }
    if (
      !Array.isArray(modalidadesColaboracion) ||
      modalidadesColaboracion.length === 0 ||
      modalidadesColaboracion.some((m) => !Object.values(ModalidadColaboracion).includes(m))
    ) {
      throw new DomainError('Debe indicarse al menos una modalidad de colaboración válida');
    }
    if (!colectivo) throw new DomainError('El proyecto debe pertenecer a un colectivo');

    this.id = id;
    this.titulo = titulo;
    this.descripcion = descripcion;
    this.unidadCompromiso = unidadCompromiso;
    this.cantidadHoras = cantidadHoras;
    this.modalidadesColaboracion = modalidadesColaboracion;
    this.estado = EstadoProyecto.PUBLICADO;
    this.fechaAlta = new Date();
    this.fechaCierre = null;
    this.colectivo = colectivo;
    this.habilidadesRequeridas = habilidadesRequeridas; // Instancias de Habilidad
    this.colaboraciones = [];
  }

  estaCerrado() {
    return this.estado === EstadoProyecto.CERRADO;
  }


  anotarColaborador(personaColaboradora) {
    if (this.estaCerrado()) {
      throw new ProyectoCerradoError(this.id);
    }
    if (!personaColaboradora.poseeAlgunaHabilidad(this.habilidadesRequeridas)) {
      throw new HabilidadNoCumpleError(this.id);
    }

    const colaboracion = new Colaboracion({ personaColaboradora, proyecto: this });
    this.colaboraciones.push(colaboracion);
    personaColaboradora._agregarColaboracion(colaboracion);

    return colaboracion;
  }
  
  cerrar() {
    if (this.estaCerrado()) {
      throw new ProyectoCerradoError(this.id);
    }
    this.estado = EstadoProyecto.CERRADO;
    this.fechaCierre = new Date();
  }
}

module.exports = Proyecto;
const DatosIdentificacionRequeridosError = require('./errors/DatosIdentificacionRequeridosError');

class PersonaColaboradora {
  constructor({
    id,
    nombreFantasia = null,
    nombre = null,
    apellido = null,
    pronombres = [],
    presentacion = null,
    cuentas = [],
    habilidades = [],
  }) {
    const tieneNombreFantasia = !!nombreFantasia;
    const tieneNombreCompleto = !!nombre && !!apellido;
    const tieneCuenta = cuentas.length > 0;

    if (!tieneNombreFantasia && !tieneNombreCompleto && !tieneCuenta) {
      throw new DatosIdentificacionRequeridosError();
    }

    this.id = id;
    this.nombreFantasia = nombreFantasia;
    this.nombre = nombre;
    this.apellido = apellido;
    this.pronombres = pronombres;
    this.presentacion = presentacion;
    this.cuentas = cuentas; // Instancias de Cuenta
    this.habilidades = habilidades; // Instancias de Habilidad
    this.colaboraciones = [];
  }

  poseeAlgunaHabilidad(habilidadesRequeridas) {
    return this.habilidades.some((h) =>
      habilidadesRequeridas.some((req) => req.id === h.id)
    );
  }

  // Lo invoca Proyecto al anotar, no se usa desde afuera del dominio.
  _agregarColaboracion(colaboracion) {
    this.colaboraciones.push(colaboracion);
  }
}

module.exports = PersonaColaboradora;
import {DatosIdentificacionRequeridosError} from './errors/DatosIdentificacionRequeridosError.js';
import { randomUUID } from 'node:crypto';
export class PersonaColaboradora {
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

    this.id = id ?? randomUUID();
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
    if (!habilidadesRequeridas || habilidadesRequeridas.length === 0) {
        return true;
    }

    if (!this.habilidades || this.habilidades.length === 0) {
        return false;
    }

    return this.habilidades.some((h) =>
        habilidadesRequeridas.some((req) => req.id === h.id)
    );
  }

  // Lo invoca el Service de Colaboracion al anotar, no se usa desde afuera del dominio.
  _agregarColaboracion(colaboracion) {
    this.colaboraciones.push(colaboracion);
  }
}
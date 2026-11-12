import {DatosIdentificacionRequeridosError} from './errors/DatosIdentificacionRequeridosError.js';
import {Cuenta} from './Cuenta.js'
import {TipoCuenta} from './enums/TipoCuenta.js';
import { randomUUID } from 'node:crypto';
import { ConflictError } from './errors/ConflictError.js';
import { NotFoundError } from './errors/NotFoundError.js';
import { DomainError } from './errors/DomainError.js';
import { Notificacion } from './Notificacion.js';
import { MedioDeContacto } from './MedioDeContacto.js';
import { Habilidad } from './Habilidad.js';
export class PersonaColaboradora {
  constructor({ id, nombreFantasia = null, nombre = null, apellido = null, pronombres = [], presentacion = null, aceptaMensajeriaInterna = false, cuentas = [], mediosDeContacto = [], habilidades = [] }) {
    const tieneNombreFantasia = !!nombreFantasia
    const tieneNombreCompleto = !!nombre && !!apellido
    const tieneCuenta = cuentas.length > 0

    if (typeof aceptaMensajeriaInterna !== "boolean") throw new DomainError("El argumento aceptaMensajeriaInterna debe ser un boolean")

    if (!tieneNombreFantasia && !tieneNombreCompleto && !tieneCuenta) {
      throw new DatosIdentificacionRequeridosError()
    }

    this.id = id ?? randomUUID()
    this.nombreFantasia = nombreFantasia
    this.nombre = nombre
    this.apellido = apellido
    this.pronombres = pronombres
    this.presentacion = presentacion
    this.aceptaMensajeriaInterna = aceptaMensajeriaInterna
    this.cuentas = cuentas.map(c => (c instanceof Cuenta ? c : new Cuenta(c)))
    this.mediosDeContacto = PersonaColaboradora.crearMediosDeContacto(mediosDeContacto)
    this.habilidades = habilidades.map(h => (h instanceof Habilidad ? h : new Habilidad(h)))
    this.postulaciones = []
    this.notificacionesRecibidas = []
  }

  poseeAlgunaHabilidad(habilidadesRequeridas) {
    if (!habilidadesRequeridas || habilidadesRequeridas.length === 0) {
      return true
    }

    if (!this.habilidades || this.habilidades.length === 0) {
      return false
    }

    return this.habilidades.some(h => habilidadesRequeridas.some(req => req.codigo === h.codigo))
  }

  //entrega 2: habiulidades requeridas obligatorias(debe tenerlas todas??)
  poseeTodasLasHabilidades(habilidadesRequeridas) {
  if (!habilidadesRequeridas || habilidadesRequeridas.length === 0) {
    return true
  }

  return habilidadesRequeridas.every(req => this.habilidades.some(h => h.codigo === req.codigo))
}

  // Métodos de negocio para cuentas (Agregar, Modificar, Eliminar)
  agregarCuenta(cuentaData) {
    const nuevaCuenta = new Cuenta(cuentaData)
    const existe = this.cuentas.some(c => c.tipo === nuevaCuenta.tipo && c.nombreUsuario === nuevaCuenta.nombreUsuario)
    if (existe) {
      throw new ConflictError("La cuenta ya se encuentra registrada para este colaborador.")
    }
    this.cuentas.push(nuevaCuenta)
  }

  eliminarCuenta(nombreUsuario, tipo) {
    const index = this.cuentas.findIndex(c => c.nombreUsuario === nombreUsuario && c.tipo === tipo)
    if (index === -1) {
      throw new NotFoundError("La cuenta especificada no existe.")
    }
    this.cuentas.splice(index, 1)
  }

  modificarCuenta(nombreUsuarioViejo, tipoViejo, nuevosDatos) {
    const cuenta = this.cuentas.find(c => c.nombreUsuario === nombreUsuarioViejo && c.tipo === tipoViejo)
    if (!cuenta) {
      throw new NotFoundError("La cuenta a modificar no fue encontrada.")
    }
    if (nuevosDatos.nombreUsuario) cuenta.nombreUsuario = nuevosDatos.nombreUsuario
    if (nuevosDatos.tipo) {
      if (!Object.values(TipoCuenta).includes(nuevosDatos.tipo)) {
        throw new DomainError(`Tipo de cuenta inválido: ${nuevosDatos.tipo}`)
      }
      cuenta.tipo = nuevosDatos.tipo
    }
  }

  actualizarDatos({
    nombreFantasia = this.nombreFantasia,
    nombre = this.nombre,
    apellido = this.apellido,
    pronombres = this.pronombres,
    presentacion = this.presentacion,
    aceptaMensajeriaInterna = this.aceptaMensajeriaInterna,
    habilidades = this.habilidades,
  }) {
    if (typeof aceptaMensajeriaInterna !== "boolean") throw new DomainError("El argumento aceptaMensajeriaInterna debe ser un boolean")
    if (!Array.isArray(habilidades) || habilidades.some(h => !(h instanceof Habilidad))) throw new DomainError("Las habilidades deben ser una lista de instancias de Habilidad")

    const tieneNombreFantasia = !!nombreFantasia
    const tieneNombreCompleto = !!nombre && !!apellido
    const tieneCuenta = this.cuentas.length > 0

    if (!tieneNombreFantasia && !tieneNombreCompleto && !tieneCuenta) {
      throw new DomainError("La persona colaboradora no puede quedarse sin datos de identificación.")
    }

    Object.assign(this, { nombreFantasia, nombre, apellido, pronombres, presentacion, aceptaMensajeriaInterna, habilidades })
  }

  agregarNotificacionRecibida(nuevaNotificacion) {
    if (!(nuevaNotificacion instanceof Notificacion)) throw new DomainError("La notificación debe ser una instancia de Notificacion")

    this.notificacionesRecibidas.push(nuevaNotificacion)
  }

  agregarMedioDeContacto(nuevoMedio) {
    if (!(nuevoMedio instanceof MedioDeContacto)) throw new DomainError("El medio de contacto debe ser una instancia de MedioDeContacto")

    this.mediosDeContacto = PersonaColaboradora.crearMediosDeContacto([...this.mediosDeContacto, nuevoMedio])
    return nuevoMedio
  }

  static crearMediosDeContacto(mediosDeContacto) {
    if (!Array.isArray(mediosDeContacto)) throw new DomainError("Los medios de contacto deben ser una lista")

    const medios = mediosDeContacto.map(medio => {
      if (!medio || typeof medio !== "object") throw new DomainError("El medio de contacto debe tener un tipo y un valor")
      return medio instanceof MedioDeContacto ? medio : new MedioDeContacto(medio)
    })

    const registrados = new Set()

    for (const medio of medios) {
      const clave = `${medio.tipo}:${medio.valor.toLowerCase()}`
      if (registrados.has(clave)) throw new ConflictError("El medio de contacto ya se encuentra registrado para este colaborador.")
      registrados.add(clave)
    }
    return medios
  }

  obtenerMedioDeContactoPorId(medioId) {
    const medio = this.mediosDeContacto.find(medio => medio.id === medioId)
    if (!medio) throw new NotFoundError("El medio de contacto especificado no existe para este colaborador.")
    return medio
  }

  actualizarMedioDeContacto(medioId, { tipo, valor }) {
    const medio = this.obtenerMedioDeContactoPorId(medioId)
    const actualizado = new MedioDeContacto({
      id: medio.id,
      tipo: tipo === undefined ? medio.tipo : tipo,
      valor: valor === undefined ? medio.valor : valor,
    })
    const nuevosMedios = this.mediosDeContacto.map(actual => actual.id === medioId ? actualizado : actual)
    this.mediosDeContacto = PersonaColaboradora.crearMediosDeContacto(nuevosMedios)
    return actualizado
  }

  eliminarMedioDeContacto(medioId) {
    this.obtenerMedioDeContactoPorId(medioId)
    this.mediosDeContacto = this.mediosDeContacto.filter(medio => medio.id !== medioId)
  }

  agregarHabilidad(nuevaHabilidad) {
    if (!(nuevaHabilidad instanceof Habilidad)) throw new DomainError("La habilidad debe ser una instancia de Habilidad")

    this.habilidades.push(nuevaHabilidad)
  }

  habilitarMensajeriaInterna() {
    this.aceptaMensajeriaInterna = true
  }

  deshabilitarMensajeriaInterna() {
    this.aceptaMensajeriaInterna = false
  }

  _agregarPostulacion(postulacion) {
    this.postulaciones.push(postulacion)
  }

  encajaConPerfil(perfil) {
        const habilidadesColaborador = this.habilidades.map((h) => h.codigo);
        return perfil.habilidadesRequeridas.every((requerida) =>
            habilidadesColaborador.includes(requerida.codigo)
        );
    }
}

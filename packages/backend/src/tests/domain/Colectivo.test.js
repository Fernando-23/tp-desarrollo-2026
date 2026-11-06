import { Colectivo } from "../../domain/Colectivo.js"
import { TipoColectivo } from "../../domain/TipoColectivo.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { ColectivoMissingFieldError, ColectivoParamInvalidoError } from "../../domain/errors/ColectivoErrors.js"
import { Pais } from "../../domain/Pais.js"
import { Provincia } from "../../domain/Provincia.js"
import { Notificacion } from "../../domain/Notificacion.js"
import { describe, it, expect } from "@jest/globals"

const datosValidos = () => ({
  nombre: "Ayuda Escolar",
  descripcion: "Colectivo dedicado a apoyo escolar",
  tipo: new TipoColectivo({ nombre: "ONG" }),
})

const notificacionValida = () => Object.create(Notificacion.prototype)

describe("Colectivo", () => {
  describe("validaciones de creación", () => {
    it("lanza DomainError si falta el nombre", () => {
      expect(() => new Colectivo({ ...datosValidos(), nombre: undefined })).toThrow(DomainError)
      expect(() => new Colectivo({ ...datosValidos(), nombre: undefined })).toThrow(ColectivoMissingFieldError)
    })

    it("lanza DomainError si falta la descripcion", () => {
      expect(() => new Colectivo({ ...datosValidos(), descripcion: undefined })).toThrow(ColectivoMissingFieldError)
    })

    it("lanza DomainError si falta el tipo", () => {
      expect(() => new Colectivo({ ...datosValidos(), tipo: undefined })).toThrow(ColectivoParamInvalidoError)
    })

    it("lanza DomainError si pais no es instancia de Pais", () => {
      expect(() => new Colectivo({ ...datosValidos(), pais: { nombre: "Argentina" } })).toThrow(ColectivoParamInvalidoError)
    })

    it("lanza DomainError si provincia no es instancia de Provincia", () => {
      expect(() => new Colectivo({ ...datosValidos(), provincia: { nombre: "Buenos Aires" } })).toThrow(ColectivoParamInvalidoError)
    })

    it("acepta pais null explícitamente sin lanzar error", () => {
      expect(() => new Colectivo({ ...datosValidos(), pais: null })).not.toThrow()
    })
  })

  describe("creación válida", () => {
    it("crea el colectivo con los datos provistos", () => {
      const colectivo = new Colectivo(datosValidos())

      expect(colectivo.nombre).toBe("Ayuda Escolar")
      expect(colectivo.descripcion).toBe("Colectivo dedicado a apoyo escolar")
      expect(colectivo.tipo.nombre).toBe("ONG")
      expect(colectivo.proyectos).toEqual([])
      expect(colectivo.notificacionesEnviadas).toEqual([])
    })

    it("genera un id automáticamente si no se provee", () => {
      const colectivo = new Colectivo(datosValidos())
      expect(colectivo.id).toBeDefined()
      expect(typeof colectivo.id).toBe("string")
    })

    it("usa el id provisto en lugar de generar uno nuevo", () => {
      const colectivo = new Colectivo({ ...datosValidos(), id: "colectivo-1" })
      expect(colectivo.id).toBe("colectivo-1")
    })

    it("acepta una instancia válida de Pais y Provincia", () => {
      const pais = new Pais({ nombre: "Argentina" })
      const provincia = new Provincia({ nombre: "Buenos Aires" })

      const colectivo = new Colectivo({ ...datosValidos(), pais, provincia })

      expect(colectivo.pais).toBe(pais)
      expect(colectivo.provincia).toBe(provincia)
    })
  })

  describe("agregarProyecto", () => {
    it("agrega un proyecto a la lista de proyectos", () => {
      const colectivo = new Colectivo(datosValidos())
      const proyecto = { id: "pr1", nombre: "Proyecto X" }

      colectivo.agregarProyecto(proyecto)

      expect(colectivo.proyectos).toHaveLength(1)
      expect(colectivo.proyectos[0]).toBe(proyecto)
    })

    it("permite agregar múltiples proyectos", () => {
      const colectivo = new Colectivo(datosValidos())
      colectivo.agregarProyecto({ id: "pr1" })
      colectivo.agregarProyecto({ id: "pr2" })

      expect(colectivo.proyectos).toHaveLength(2)
    })
  })

  describe("agregarNotificacion", () => {
    it("agrega una notificación a la lista de notificaciones enviadas", () => {
      const colectivo = new Colectivo(datosValidos())
      const notificacion = notificacionValida()

      colectivo.agregarNotificacion(notificacion)

      expect(colectivo.notificacionesEnviadas).toHaveLength(1)
      expect(colectivo.notificacionesEnviadas[0]).toBe(notificacion)
    })

    it("permite agregar múltiples notificaciones", () => {
      const colectivo = new Colectivo(datosValidos())

      colectivo.agregarNotificacion(notificacionValida())
      colectivo.agregarNotificacion(notificacionValida())

      expect(colectivo.notificacionesEnviadas).toHaveLength(2)
    })

    it("lanza DomainError si no recibe una instancia de Notificacion", () => {
      const colectivo = new Colectivo(datosValidos())

      expect(() => colectivo.agregarNotificacion({})).toThrow(DomainError)
      expect(() => colectivo.agregarNotificacion({})).toThrow("La notificación debe ser una instancia de Notificación")
    })

    it("lanza DomainError si recibe null o undefined", () => {
      const colectivo = new Colectivo(datosValidos())

      expect(() => colectivo.agregarNotificacion(null)).toThrow(DomainError)
      expect(() => colectivo.agregarNotificacion(undefined)).toThrow(DomainError)
    })

    it("no modifica la lista si la notificación es inválida", () => {
      const colectivo = new Colectivo(datosValidos())

      expect(() => colectivo.agregarNotificacion({})).toThrow()

      expect(colectivo.notificacionesEnviadas).toEqual([])
    })
  })
})

describe("actualizar datos generales del colectivo", () => {
  it("valida todos los campos antes de modificar el objeto", () => {
    const colectivo = new Colectivo(datosValidos())
    expect(() => colectivo.actualizarDatosGenerales({ nombre: "Nuevo nombre", ciudad: "ab" })).toThrow(DomainError)
    expect(colectivo.nombre).toBe("Ayuda Escolar")
    expect(colectivo.ciudad).toBeNull()
  })

  it("normaliza cambios parciales, quita ciudad y conserva relaciones y listas", () => {
    const colectivo = new Colectivo({ ...datosValidos(), ciudad: "Avellaneda" })
    const tipo = colectivo.tipo
    const proyectos = colectivo.proyectos
    expect(colectivo.actualizarDatosGenerales({ nombre: "  Nuevo nombre  ", ciudad: "  " })).toEqual({ nombre: "Nuevo nombre", ciudad: null })
    expect(colectivo.descripcion).toBe(datosValidos().descripcion)
    expect(colectivo.tipo).toBe(tipo)
    expect(colectivo.proyectos).toBe(proyectos)
  })

  it.each([{}, { tipo: "ong" }, { nombre: null }, { nombre: "a" }, { descripcion: "corta" }, { ciudad: 123 }])("rechaza una actualización inválida %p", datos => {
    const colectivo = new Colectivo(datosValidos())
    expect(() => colectivo.actualizarDatosGenerales(datos)).toThrow(DomainError)
  })
})

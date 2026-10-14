import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js"
import { DatosIdentificacionRequeridosError } from "../../domain/errors/DatosIdentificacionRequeridosError.js"
import { ConflictError } from "../../domain/errors/ConflictError.js"
import { NotFoundError } from "../../domain/errors/NotFoundError.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { describe, it, expect } from "@jest/globals"

const cuentaFake = { nombreUsuario: "ana123", tipo: "GITHUB" }
const habilidadFake = codigo => ({
  codigo: codigo,
  id: codigo,
  titulo: `Habilidad ${codigo}`,
  descripcion: `Descripción de la habilidad ${codigo}`,
})

describe("PersonaColaboradora", () => {
  describe("validación de identificación", () => {
    it("lanza DatosIdentificacionRequeridosError si no tiene nombre de fantasía, nombre completo ni cuenta", () => {
      expect(() => new PersonaColaboradora({})).toThrow(DatosIdentificacionRequeridosError)
    })

    it("lanza el error si solo tiene nombre sin apellido", () => {
      expect(() => new PersonaColaboradora({ nombre: "Ana" })).toThrow(DatosIdentificacionRequeridosError)
    })

    it("lanza el error si solo tiene apellido sin nombre", () => {
      expect(() => new PersonaColaboradora({ apellido: "Pérez" })).toThrow(DatosIdentificacionRequeridosError)
    })

    it("permite crearla solo con nombre de fantasía", () => {
      expect(() => new PersonaColaboradora({ nombreFantasia: "AnaDev" })).not.toThrow()
    })

    it("permite crearla solo con nombre y apellido completos", () => {
      expect(() => new PersonaColaboradora({ nombre: "Ana", apellido: "Pérez" })).not.toThrow()
    })

    it("permite crearla solo con una cuenta registrada", () => {
      expect(() => new PersonaColaboradora({ cuentas: [cuentaFake] })).not.toThrow()
    })
  })

  describe("creación válida", () => {
    it("asigna valores por defecto para los campos opcionales", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })

      expect(persona.pronombres).toEqual([])
      expect(persona.cuentas).toEqual([])
      expect(persona.habilidades).toEqual([])
      expect(persona.colaboraciones).toEqual([])
      expect(persona.mediosDeContacto).toEqual([])
      expect(persona.notificacionesRecibidas).toEqual([])
      expect(persona.presentacion).toBeNull()
    })

    it("guarda los datos provistos", () => {
      const persona = new PersonaColaboradora({
        id: "p1",
        nombre: "Ana",
        apellido: "Pérez",
        pronombres: ["ella"],
        presentacion: "Desarrolladora frontend",
        aceptaMensajeriaInterna: true,
        cuentas: [cuentaFake],
        habilidades: [habilidadFake("h1")],
      })

      expect(persona.id).toBe("p1")
      expect(persona.nombre).toBe("Ana")
      expect(persona.apellido).toBe("Pérez")
      expect(persona.pronombres).toEqual(["ella"])
      expect(persona.presentacion).toBe("Desarrolladora frontend")
      expect(persona.aceptaMensajeriaInterna).toBe(true)
      expect(persona.cuentas).toEqual([cuentaFake])
    })
  })

  describe("poseeAlgunaHabilidad", () => {
    it("devuelve true si el proyecto no requiere ninguna habilidad", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })
      expect(persona.poseeAlgunaHabilidad([])).toBe(true)
      expect(persona.poseeAlgunaHabilidad(undefined)).toBe(true)
    })

    it("devuelve false si la persona no tiene habilidades pero el proyecto sí las requiere", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })
      expect(persona.poseeAlgunaHabilidad([habilidadFake("h1")])).toBe(false)
    })

    it("devuelve true si la persona posee al menos una de las habilidades requeridas", () => {
      const persona = new PersonaColaboradora({
        nombreFantasia: "AnaDev",
        habilidades: [habilidadFake("h1"), habilidadFake("h2")],
      })

      expect(persona.poseeAlgunaHabilidad([habilidadFake("h2"), habilidadFake("h3")])).toBe(true)
    })

    it("devuelve false si ninguna habilidad de la persona coincide con las requeridas", () => {
      const persona = new PersonaColaboradora({
        nombreFantasia: "AnaDev",
        habilidades: [habilidadFake("h1")],
      })

      expect(persona.poseeAlgunaHabilidad([habilidadFake("h9")])).toBe(false)
    })
  })

  describe("gestión de cuentas en el dominio", () => {
    it("permite agregar una cuenta nueva", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev", cuentas: [cuentaFake] })
      const cuentaNueva = { nombreUsuario: "ana_git", tipo: "GITHUB" }

      persona.agregarCuenta(cuentaNueva)

      expect(persona.cuentas).toHaveLength(2)
      expect(persona.cuentas).toContainEqual(cuentaNueva)
    })

    it("lanza ConflictError si la cuenta ya está registrada", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev", cuentas: [cuentaFake] })

      expect(() => persona.agregarCuenta({ ...cuentaFake })).toThrow(ConflictError)
    })

    it("permite eliminar una cuenta existente", () => {
      const persona = new PersonaColaboradora({
        nombreFantasia: "AnaDev",
        cuentas: [cuentaFake],
      })

      persona.eliminarCuenta("ana123", "GITHUB")

      expect(persona.cuentas).toHaveLength(0)
    })

    it("lanza NotFoundError al eliminar una cuenta que no existe", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev", cuentas: [cuentaFake] })

      expect(() => persona.eliminarCuenta("no-existe", "GITHUB")).toThrow(NotFoundError)
    })

    it("permite modificar el nombre de usuario de una cuenta existente", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev", cuentas: [cuentaFake] })

      persona.modificarCuenta("ana123", "GITHUB", { nombreUsuario: "ana_nueva" })

      expect(persona.cuentas[0].nombreUsuario).toBe("ana_nueva")
    })

    it("lanza NotFoundError al modificar una cuenta que no existe", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev", cuentas: [cuentaFake] })

      expect(() => persona.modificarCuenta("no-existe", "GITHUB", { nombreUsuario: "x" })).toThrow(NotFoundError)
    })

    it("lanza DomainError si el nuevo tipo de cuenta es inválido", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev", cuentas: [cuentaFake] })

      expect(() => persona.modificarCuenta("ana123", "GITHUB", { tipo: "INEXISTENTE" })).toThrow(DomainError)
    })
  })

  describe("actualizarDatos", () => {
    it("actualiza solo los campos recibidos y deja el resto igual", () => {
      const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Pérez", presentacion: "Hola" })

      persona.actualizarDatos({ presentacion: "Nueva presentación" })

      expect(persona.presentacion).toBe("Nueva presentación")
      expect(persona.nombre).toBe("Ana")
      expect(persona.apellido).toBe("Pérez")
    })

    it("lanza DomainError si la persona se queda sin datos de identificación", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })

      expect(() => persona.actualizarDatos({ nombreFantasia: null })).toThrow(DomainError)
    })
  })

  describe("agregarNotificacionEnviada", () => {
    it("lanza DomainError si no recibe una instancia de Notificacion", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })

      expect(() => persona.agregarNotificacionEnviada({})).toThrow(DomainError)
    })
  })

  describe("agregarMedioDeContacto", () => {
    it("lanza DomainError si no recibe una instancia de MedioDeContacto", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })

      expect(() => persona.agregarMedioDeContacto({})).toThrow(DomainError)
    })
  })

  describe("_agregarColaboracion", () => {
    it("agrega la colaboración a la lista interna", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })
      const colaboracionFake = { id: "c1" }

      persona._agregarColaboracion(colaboracionFake)

      expect(persona.colaboraciones).toHaveLength(1)
      expect(persona.colaboraciones[0]).toBe(colaboracionFake)
    })
  })
})

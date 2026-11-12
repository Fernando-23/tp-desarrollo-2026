import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js"
import { Habilidad } from "../../domain/Habilidad.js"
import { DatosIdentificacionRequeridosError } from "../../domain/errors/DatosIdentificacionRequeridosError.js"
import { ConflictError } from "../../domain/errors/ConflictError.js"
import { NotFoundError } from "../../domain/errors/NotFoundError.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { describe, it, expect, beforeEach } from "@jest/globals"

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
      expect(persona.postulaciones).toEqual([])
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
    it("reemplaza habilidades, conserva las omitidas y permite quitar todas", () => {
      const react = new Habilidad(habilidadFake("react"))
      const node = new Habilidad(habilidadFake("node.js"))
      const persona = new PersonaColaboradora({ nombreFantasia: "Ana", habilidades: [react] })
      persona.actualizarDatos({ habilidades: [node], presentacion: "Backend" })
      expect(persona.habilidades).toEqual([node])
      persona.actualizarDatos({ nombreFantasia: "AnaDev" })
      expect(persona.habilidades).toEqual([node])
      persona.actualizarDatos({ habilidades: [] })
      expect(persona.habilidades).toEqual([])
    })

    it.each([null, "react", ["react"], [{}]].map(habilidades => [habilidades]))("rechaza habilidades inválidas %p sin modificar otros campos", habilidades => {
      const persona = new PersonaColaboradora({ nombreFantasia: "Ana", habilidades: [new Habilidad(habilidadFake("react"))] })
      const anterior = { ...persona }
      expect(() => persona.actualizarDatos({ nombreFantasia: "Nuevo", aceptaMensajeriaInterna: true, habilidades })).toThrow(DomainError)
      expect({ ...persona }).toEqual(anterior)
    })

    it("actualiza solo los campos recibidos y deja el resto igual", () => {
      const persona = new PersonaColaboradora({ nombre: "Ana", apellido: "Pérez", presentacion: "Hola" })

      persona.actualizarDatos({ presentacion: "Nueva presentación" })

      expect(persona.presentacion).toBe("Nueva presentación")
      expect(persona.nombre).toBe("Ana")
      expect(persona.apellido).toBe("Pérez")
    })

    it("rechaza un cambio que deja sin identificación sin modificar otros datos o aceptación", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev", presentacion: "Original" })

      expect(() => persona.actualizarDatos({
        nombreFantasia: null,
        presentacion: "Nueva",
        aceptaMensajeriaInterna: true,
      })).toThrow(DomainError)

      expect(persona.nombreFantasia).toBe("AnaDev")
      expect(persona.presentacion).toBe("Original")
      expect(persona.aceptaMensajeriaInterna).toBe(false)
    })

    it("rechaza aceptación no booleana sin cambiar los datos personales", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })

      expect(() => persona.actualizarDatos({ nombreFantasia: "Nuevo", aceptaMensajeriaInterna: "false" })).toThrow(DomainError)

      expect(persona.nombreFantasia).toBe("AnaDev")
      expect(persona.aceptaMensajeriaInterna).toBe(false)
    })
  })

  describe("actualizarMedioDeContacto", () => {
    it("rechaza un cambio de tipo si el valor resultante es incompatible, sin alterar otros medios", () => {
      const persona = new PersonaColaboradora({
        nombreFantasia: "Ana",
        aceptaMensajeriaInterna: true,
        mediosDeContacto: [
          { tipo: "EMAIL", valor: "ana@example.com" },
          { tipo: "SMS", valor: "+5491123456789" },
        ],
      })
      const contactosOriginales = persona.mediosDeContacto

      expect(() => persona.actualizarMedioDeContacto(contactosOriginales[0].id, { tipo: "SMS" })).toThrow(DomainError)

      expect(persona.mediosDeContacto).toBe(contactosOriginales)
      expect(persona.mediosDeContacto[0].valor).toBe("ana@example.com")
      expect(persona.aceptaMensajeriaInterna).toBe(true)
    })

    it("rechaza una edición que duplica otro medio sin perder el original", () => {
      const persona = new PersonaColaboradora({
        nombreFantasia: "Ana",
        mediosDeContacto: [
          { tipo: "EMAIL", valor: "ana@example.com" },
          { tipo: "EMAIL", valor: "otra@example.com" },
        ],
      })
      const contactosOriginales = persona.mediosDeContacto

      expect(() => persona.actualizarMedioDeContacto(contactosOriginales[0].id, {
        valor: " OTRA@example.com ",
      })).toThrow(ConflictError)

      expect(persona.mediosDeContacto).toBe(contactosOriginales)
      expect(persona.mediosDeContacto[0].valor).toBe("ana@example.com")
    })
  })

  describe("agregarNotificacionRecibida", () => {
    it("lanza DomainError si no recibe una instancia de Notificacion", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })

      expect(() => persona.agregarNotificacionRecibida({})).toThrow(DomainError)
    })
  })

  describe("agregarMedioDeContacto", () => {
    it("lanza DomainError si no recibe una instancia de MedioDeContacto", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })

      expect(() => persona.agregarMedioDeContacto({})).toThrow(DomainError)
    })
  })

  describe("_agregarPostulacion", () => {
    it("agrega la postulación a la lista interna", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })
      const postulacionFake = { id: "c1" }

      persona._agregarPostulacion(postulacionFake)

      expect(persona.postulaciones).toHaveLength(1)
      expect(persona.postulaciones[0]).toBe(postulacionFake)
    })
  })

  describe("encajaConPerfil", () => {
    let cypress
    let selenium
    let pandas
    let colaborador

    beforeEach(() => {
      cypress = new Habilidad({ titulo: "Testing E2E", codigo: "cypress", descripcion: "Testing con Cypress" })
      selenium = new Habilidad({ titulo: "Selenium", codigo: "selenium", descripcion: "Testing con Selenium" })
      pandas = new Habilidad({ titulo: "Pandas", codigo: "pandas", descripcion: "Análisis de datos con Pandas" })

      colaborador = new PersonaColaboradora({ nombreFantasia: "Ana", habilidades: [cypress, pandas] })
    })

    it("encaja si tiene la habilidad requerida", () => {
      const perfil = { habilidadesRequeridas: [cypress] }

      expect(colaborador.encajaConPerfil(perfil)).toBe(true)
    })

    it("encaja si tiene todas las habilidades requeridas", () => {
      const perfil = { habilidadesRequeridas: [cypress, pandas] }

      expect(colaborador.encajaConPerfil(perfil)).toBe(true)
    })

    it("no encaja si le falta alguna habilidad requerida", () => {
      const perfil = { habilidadesRequeridas: [cypress, selenium] }

      expect(colaborador.encajaConPerfil(perfil)).toBe(false)
    })

    it("las habilidades opcionales no influyen", () => {
      const perfil = { habilidadesRequeridas: [cypress], habilidadesOpcionales: [selenium] }

      expect(colaborador.encajaConPerfil(perfil)).toBe(true)
    })

    it("compara por código y no por instancia", () => {
      const otraInstanciaDeCypress = new Habilidad({ titulo: "Cypress", codigo: "cypress", descripcion: "Otra instancia" })
      const perfil = { habilidadesRequeridas: [otraInstanciaDeCypress] }

      expect(colaborador.encajaConPerfil(perfil)).toBe(true)
    })

    it("no encaja si el colaborador no tiene habilidades", () => {
      const sinHabilidades = new PersonaColaboradora({ nombreFantasia: "Beto" })
      const perfil = { habilidadesRequeridas: [cypress] }

      expect(sinHabilidades.encajaConPerfil(perfil)).toBe(false)
    })
  })

  describe("poseeTodasLasHabilidades", () => {
    it("devuelve true si no se requiere ninguna", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })
      expect(persona.poseeTodasLasHabilidades([])).toBe(true)
      expect(persona.poseeTodasLasHabilidades(undefined)).toBe(true)
    })

    it("devuelve true si posee todas las requeridas", () => {
      const persona = new PersonaColaboradora({
        nombreFantasia: "AnaDev",
        habilidades: [habilidadFake("h1"), habilidadFake("h2"), habilidadFake("h3")],
      })
      expect(persona.poseeTodasLasHabilidades([habilidadFake("h1"), habilidadFake("h2")])).toBe(true)
    })

    it("devuelve false si falta alguna", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev", habilidades: [habilidadFake("h1")] })
      expect(persona.poseeTodasLasHabilidades([habilidadFake("h1"), habilidadFake("h2")])).toBe(false)
    })

    it("devuelve false si no tiene habilidades y se requiere alguna", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })
      expect(persona.poseeTodasLasHabilidades([habilidadFake("h1")])).toBe(false)
    })
  })

  describe("mensajería interna", () => {
    it("es false por defecto", () => {
      expect(new PersonaColaboradora({ nombreFantasia: "AnaDev" }).aceptaMensajeriaInterna).toBe(false)
    })

    it("habilitarMensajeriaInterna la activa y deshabilitar la desactiva", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })
      persona.habilitarMensajeriaInterna()
      expect(persona.aceptaMensajeriaInterna).toBe(true)
      persona.deshabilitarMensajeriaInterna()
      expect(persona.aceptaMensajeriaInterna).toBe(false)
    })

    it("lanza DomainError si aceptaMensajeriaInterna no es boolean", () => {
      expect(() => new PersonaColaboradora({ nombreFantasia: "AnaDev", aceptaMensajeriaInterna: "si" })).toThrow(DomainError)
    })
  })
})

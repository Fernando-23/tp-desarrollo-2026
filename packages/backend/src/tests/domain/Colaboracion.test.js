import { Colaboracion } from "../../domain/Colaboracion.js"
import { describe, it, expect } from "@jest/globals"
import { DomainError } from "../../domain/errors/DomainError.js"
import { Proyecto } from "../../domain/Proyecto.js"
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js"
import { Colectivo } from "../../domain/Colectivo.js"
import { TipoColectivo } from "../../domain/TipoColectivo.js"
import { ColaboracionDTO } from "../../dto/ColaboracionDTO.js"

const personaColaboradora = new PersonaColaboradora({ id: "p1", nombre: "Ana", apellido: "Pérez",  })
const colectivo = new Colectivo({ nombre: "col1", descripcion: "Un colectivo", tipo: new TipoColectivo({ nombre: "FUNDACION" }) })
const proyecto = new Proyecto({
  id: "pr1",
  titulo: "Proyecto x",
  descripcion: "Descripción del proyecto",
  colectivo,
  enlaceSistemaEnFuncionamiento: "https://ejemplo.com/sistema",
  enlaceCodigoFuente: "https://github.com/ejemplo/repo",
  fechaLimite: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
})
const fechaInscripcion = new Date("2026-01-15")

describe("Colaboracion", () => {
  it("crea una instancia con los datos provistos", () => {
    const colaboracion = new Colaboracion({
      id: "c1",
      personaColaboradora,
      proyecto,
      fechaInscripcion,
      esAnonima: true,
    })

    expect(colaboracion.id).toBe("c1")
    expect(colaboracion.personaColaboradora).toBe(personaColaboradora)
    expect(colaboracion.proyecto).toBe(proyecto)
    expect(colaboracion.fechaInscripcion).toBe(fechaInscripcion)
    expect(colaboracion.esAnonima).toBe(true)
  })

  it("usa la fecha actual como fechaInscripcion por defecto si no se pasa", () => {
    const antes = new Date()

    const colaboracion = new Colaboracion({
      id: "c1",
      personaColaboradora,
      proyecto,
    })

    const despues = new Date()

    expect(colaboracion.fechaInscripcion).toBeInstanceOf(Date)
    expect(colaboracion.fechaInscripcion.getTime()).toBeGreaterThanOrEqual(antes.getTime())
    expect(colaboracion.fechaInscripcion.getTime()).toBeLessThanOrEqual(despues.getTime())
  })

  it("lanza DomainError si el proyecto no es una instancia de Proyecto", () => {
    expect(() => new Colaboracion({ id: "c1", personaColaboradora, proyecto: {} })).toThrow(DomainError)
  })

  it("lanza DomainError si la personaColaboradora no es una instancia de PersonaColaboradora", () => {
    expect(() => new Colaboracion({ id: "c1", personaColaboradora: {}, proyecto })).toThrow(DomainError)
  })

  it("es pública (esAnonima false) por defecto", () => {
    const colaboracion = new Colaboracion({ id: "c1", personaColaboradora, proyecto })
    expect(colaboracion.esAnonima).toBe(false)
  })

  it("lanza DomainError si esAnonima no es un boolean", () => {
    expect(() => new Colaboracion({ id: "c1", personaColaboradora, proyecto, esAnonima: "si" })).toThrow(DomainError)
    expect(() => new Colaboracion({ id: "c1", personaColaboradora, proyecto, esAnonima: 1 })).toThrow(DomainError)
  })

  it("genera un id automáticamente si no se provee", () => {
    const colaboracion = new Colaboracion({ personaColaboradora, proyecto })
    expect(typeof colaboracion.id).toBe("string")
  })

  describe("ColaboracionDTO", () => {
    const base = { id: "c1", fechaInscripcion: new Date(), proyecto: { id: "pr1" } }

    it("expone personaId si la colaboración es pública", () => {
      const dto = new ColaboracionDTO({ ...base, esAnonima: false, personaColaboradora: { id: "p1" } })
      expect(dto.personaId).toBe("p1")
    })

    it("oculta personaId si la colaboración es anónima", () => {
      const dto = new ColaboracionDTO({ ...base, esAnonima: true, personaColaboradora: { id: "p1" } })
      expect(dto.personaId).toBeNull()
      expect(dto.esAnonima).toBe(true)
    })

    it("acepta ids como string (resumen del repo)", () => {
      const dto = new ColaboracionDTO({ ...base, proyecto: "pr1", esAnonima: false, personaColaboradora: "p1" })
      expect(dto.personaId).toBe("p1")
      expect(dto.proyectoId).toBe("pr1")
    })
  })
  
})

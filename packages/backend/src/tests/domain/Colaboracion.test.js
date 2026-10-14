import { Colaboracion } from "../../domain/Colaboracion.js"
import { describe, it, expect } from "@jest/globals"
import { DomainError } from "../../domain/errors/DomainError.js"
import { Proyecto } from "../../domain/Proyecto.js"
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js"
import { Colectivo } from "../../domain/Colectivo.js"
import { TipoColectivo } from "../../domain/TipoColectivo.js"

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
})

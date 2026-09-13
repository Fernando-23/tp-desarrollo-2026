import { Colaboracion } from "../../domain/Colaboracion.js" 
import { describe, it, expect } from "@jest/globals"

describe("Colaboracion", () => {
  it("crea una instancia con los datos provistos", () => {
    const personaColaboradora = { id: "p1", nombre: "Ana" }
    const proyecto = { id: "pr1", nombre: "Proyecto X" }
    const fechaInscripcion = new Date("2026-01-15")

    const colaboracion = new Colaboracion({
      id: "c1",
      personaColaboradora,
      proyecto,
      fechaInscripcion,
    })

    expect(colaboracion.id).toBe("c1")
    expect(colaboracion.personaColaboradora).toBe(personaColaboradora)
    expect(colaboracion.proyecto).toBe(proyecto)
    expect(colaboracion.fechaInscripcion).toBe(fechaInscripcion)
  })

  it("usa la fecha actual como fechaInscripcion por defecto si no se pasa", () => {
    const antes = new Date()

    const colaboracion = new Colaboracion({
      id: "c1",
      personaColaboradora: { id: "p1" },
      proyecto: { id: "pr1" },
    })

    const despues = new Date()

    expect(colaboracion.fechaInscripcion).toBeInstanceOf(Date)
    expect(colaboracion.fechaInscripcion.getTime()).toBeGreaterThanOrEqual(antes.getTime())
    expect(colaboracion.fechaInscripcion.getTime()).toBeLessThanOrEqual(despues.getTime())
  })
})

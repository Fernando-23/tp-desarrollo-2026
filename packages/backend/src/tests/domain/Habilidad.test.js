import { Habilidad } from "../../domain/Habilidad.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { HabilidadMissingFieldError } from "../../domain/errors/HabilidadErrors.js"
import { describe, it, expect } from "@jest/globals"

describe("Habilidad", () => {
  describe("validaciones de creación", () => {
    it("lanza DomainError si falta el titulo", () => {
      expect(() => new Habilidad({ titulo: undefined, codigo: "js" })).toThrow(DomainError)
      expect(() => new Habilidad({ titulo: undefined, codigo: "js" })).toThrow(HabilidadMissingFieldError)
    })

    it("lanza DomainError si falta el codigo", () => {
      expect(() => new Habilidad({ titulo: "JavaScript", codigo: undefined })).toThrow(HabilidadMissingFieldError)
    })
  })

  describe("creación válida", () => {
    it("crea la habilidad con los datos provistos", () => {
      const habilidad = new Habilidad({
        id: "h1",
        titulo: "JavaScript",
        codigo: "javascript",
        descripcion: "Programación en JS",
      })

      expect(habilidad.id).toBe("h1")
      expect(habilidad.titulo).toBe("JavaScript")
      expect(habilidad.codigo).toBe("javascript")
      expect(habilidad.descripcion).toBe("Programación en JS")
    })

    /*it("permite crear la habilidad sin descripcion", () => {
      const habilidad = new Habilidad({ titulo: "JavaScript", codigo: "javascript" })
      expect(habilidad.descripcion).toBeUndefined()
    })*/
  })

  describe("normalizarCodigo", () => {
    it("convierte el titulo a minúsculas", () => {
      expect(Habilidad.normalizarCodigo("JavaScript")).toBe("javascript")
    })

    it("reemplaza espacios por guiones", () => {
      expect(Habilidad.normalizarCodigo("Trabajo en equipo")).toBe("trabajo_en_equipo")
    })

    it("elimina tildes y otros diacríticos", () => {
      expect(Habilidad.normalizarCodigo("Programación")).toBe("programacion")
      expect(Habilidad.normalizarCodigo("Diseño gráfico")).toBe("diseno_grafico")
    })

    it("recorta espacios al inicio y al final", () => {
      expect(Habilidad.normalizarCodigo("  Liderazgo  ")).toBe("liderazgo")
    })

    it("colapsa múltiples espacios consecutivos en un solo guion", () => {
      expect(Habilidad.normalizarCodigo("Gestión   de   proyectos")).toBe("gestion_de_proyectos")
    })
  })
})

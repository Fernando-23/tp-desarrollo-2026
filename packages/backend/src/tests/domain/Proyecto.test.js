import { Proyecto } from "../../domain/Proyecto.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { HabilidadNoCumpleError } from "../../domain/errors/HabilidadNoCumpleError.js"
import { ProyectoCerradoError } from "../../domain/errors/ProyectoCerradoError.js"
import { EstadoProyecto } from "../../domain/enums/EstadoProyecto.js"
import { UnidadCompromiso } from "../../domain/enums/UnidadCompromiso.js"
import { ModalidadColaboracion } from "../../domain/enums/ModalidadColaboracion.js"
import { describe, it, expect, jest } from "@jest/globals"
import { Colectivo } from "../../domain/Colectivo.js"
import { TipoColectivo } from "../../domain/TipoColectivo.js"

const unidadValida = Object.values(UnidadCompromiso)[0]
const modalidadValida = Object.values(ModalidadColaboracion)[0]
const colectivoFake = new Colectivo({nombre:"col1", descripcion:"Un colectivo",tipo:new TipoColectivo({nombre:"FUNDACION"})})

const datosValidos = (overrides = {}) => ({
  titulo: "Desarrollo Web",
  descripcion: "Ayuda con el sitio institucional",
  unidadCompromiso: unidadValida,
  cantidadHoras: 10,
  modalidadesColaboracion: [modalidadValida],
  colectivo: colectivoFake,
  fechaLimite: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  ...overrides,
})

// Mock de PersonaColaboradora 
const crearPersonaFake = ({ tieneHabilidad = true } = {}) => ({
  id: "persona1",
  poseeAlgunaHabilidad: jest.fn(() => tieneHabilidad),
  _agregarColaboracion: jest.fn(),
})

describe("Proyecto", () => {
  describe("validaciones de creación", () => {
    it("lanza DomainError si falta el título", () => {
      expect(() => new Proyecto(datosValidos({ titulo: undefined }))).toThrow("El proyecto debe tener un título")
    })

    it("lanza DomainError si falta la descripción", () => {
      expect(() => new Proyecto(datosValidos({ descripcion: undefined }))).toThrow("El proyecto debe tener una descripción")
    })

    it("lanza DomainError si la unidad de compromiso es inválida", () => {
      expect(() => new Proyecto(datosValidos({ unidadCompromiso: "INEXISTENTE" }))).toThrow("Unidad de compromiso inválida: INEXISTENTE")
    })

    it.each([0, -5, 3.5, "diez", null])("lanza DomainError si cantidadHoras es inválida (%p)", cantidadHoras => {
      expect(() => new Proyecto(datosValidos({ cantidadHoras }))).toThrow("La cantidad de horas debe ser un entero positivo")
    })

    it("lanza DomainError si no se indica ninguna modalidad de colaboración", () => {
      expect(() => new Proyecto(datosValidos({ modalidadesColaboracion: [] }))).toThrow("Debe indicarse al menos una modalidad de colaboración válida")
    })

    it("lanza DomainError si alguna modalidad de colaboración es inválida", () => {
      expect(() => new Proyecto(datosValidos({ modalidadesColaboracion: [modalidadValida, "INEXISTENTE"] }))).toThrow(DomainError)
    })

    it("lanza DomainError si no se provee un colectivo", () => {
      expect(() => new Proyecto(datosValidos({ colectivo: undefined }))).toThrow("El proyecto debe pertenecer a un colectivo")
    })

    it("lanza DomainError si falta la fecha límite", () => {
      expect(() => new Proyecto(datosValidos({ fechaLimite: undefined }))).toThrow("El proyecto debe tener una fecha límite válida")
    })

    it("lanza DomainError si la fecha límite no es una fecha válida", () => {
      expect(() => new Proyecto(datosValidos({ fechaLimite: "no-es-una-fecha" }))).toThrow("El proyecto debe tener una fecha límite válida")
    })

    it("lanza DomainError si la fecha límite es anterior a la fecha actual", () => {
      const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000)
      expect(() => new Proyecto(datosValidos({ fechaLimite: ayer }))).toThrow("La fecha límite debe ser posterior a la fecha actual")
    })
    
  })

  describe("creación válida", () => {
    it("crea el proyecto con estado PUBLICADO y sin fecha de cierre", () => {
      const proyecto = new Proyecto(datosValidos())

      expect(proyecto.estado).toBe(EstadoProyecto.PUBLICADO)
      expect(proyecto.fechaCierre).toBeNull()
      expect(proyecto.fechaAlta).toBeInstanceOf(Date)
      expect(proyecto.colaboraciones).toEqual([])
    })

    it("acepta múltiples modalidades de colaboración válidas", () => {
      const proyecto = new Proyecto(datosValidos({ modalidadesColaboracion: Object.values(ModalidadColaboracion) }))
      expect(proyecto.modalidadesColaboracion).toHaveLength(Object.values(ModalidadColaboracion).length)
    })
  })

  describe("estaCerrado", () => {
    it("devuelve false para un proyecto recién creado", () => {
      const proyecto = new Proyecto(datosValidos())
      expect(proyecto.estaCerrado()).toBe(false)
    })

    it("devuelve true luego de cerrar el proyecto", () => {
      const proyecto = new Proyecto(datosValidos())
      proyecto.cerrar()
      expect(proyecto.estaCerrado()).toBe(true)
    })
  })

  describe("cerrar", () => {
    it("cambia el estado a CERRADO y registra la fecha de cierre", () => {
      const proyecto = new Proyecto(datosValidos())
      proyecto.cerrar()

      expect(proyecto.estado).toBe(EstadoProyecto.CERRADO)
      expect(proyecto.fechaCierre).toBeInstanceOf(Date)
    })

    it("lanza ProyectoCerradoError si el proyecto ya está cerrado", () => {
      const proyecto = new Proyecto(datosValidos())
      proyecto.cerrar()

      expect(() => proyecto.cerrar()).toThrow(ProyectoCerradoError)
    })
  })

  describe("anotarColaborador", () => {
    it("lanza ProyectoCerradoError si el proyecto está cerrado", () => {
      const proyecto = new Proyecto(datosValidos())
      proyecto.cerrar()
      const persona = crearPersonaFake()

      expect(() => proyecto.anotarColaborador(persona)).toThrow(ProyectoCerradoError)
    })

    it("lanza HabilidadNoCumpleError si la persona no cumple ninguna habilidad requerida", () => {
      const proyecto = new Proyecto(datosValidos({ habilidadesRequeridas: [{ id: "h1" }] }))
      const persona = crearPersonaFake({ tieneHabilidad: false })

      expect(() => proyecto.anotarColaborador(persona)).toThrow(HabilidadNoCumpleError)
    })

    it("prioriza el error de cierre por sobre el de habilidad cuando ambas condiciones fallan", () => {
      const proyecto = new Proyecto(datosValidos({ habilidadesRequeridas: [{ id: "h1" }] }))
      proyecto.cerrar()
      const persona = crearPersonaFake({ tieneHabilidad: false })

      expect(() => proyecto.anotarColaborador(persona)).toThrow(ProyectoCerradoError)
    })

    it("crea la colaboración cuando el proyecto está abierto y la persona cumple los requisitos", () => {
      const proyecto = new Proyecto(datosValidos())
      const persona = crearPersonaFake()

      const colaboracion = proyecto.anotarColaborador(persona)

      expect(colaboracion.proyecto).toBe(proyecto)
      expect(colaboracion.personaColaboradora).toBe(persona)
      expect(colaboracion.fechaInscripcion).toBeInstanceOf(Date)
    })

    it("agrega la colaboración a la lista de colaboraciones del proyecto", () => {
      const proyecto = new Proyecto(datosValidos())
      const persona = crearPersonaFake()

      proyecto.anotarColaborador(persona)

      expect(proyecto.colaboraciones).toHaveLength(1)
    })

    it("sincroniza la colaboración también del lado de la persona colaboradora", () => {
      const proyecto = new Proyecto(datosValidos())
      const persona = crearPersonaFake()

      const colaboracion = proyecto.anotarColaborador(persona)

      expect(persona._agregarColaboracion).toHaveBeenCalledWith(colaboracion)
    })

    it("permite anotar a varias personas colaboradoras distintas", () => {
      const proyecto = new Proyecto(datosValidos())
      const persona1 = crearPersonaFake()
      const persona2 = crearPersonaFake()

      proyecto.anotarColaborador(persona1)
      proyecto.anotarColaborador(persona2)

      expect(proyecto.colaboraciones).toHaveLength(2)
    })
  })
})

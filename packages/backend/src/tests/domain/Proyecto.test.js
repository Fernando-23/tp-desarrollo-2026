import { Proyecto } from "../../domain/Proyecto.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { ProyectoCerradoError,ProyectoMissingFieldError,ProyectoFechaLimiteInvalidaError } from "../../domain/errors/ProyectoErrors.js"
import { EstadoProyecto } from "../../domain/enums/EstadoProyecto.js"
import { describe, it, expect } from "@jest/globals"
import { Colectivo } from "../../domain/Colectivo.js"
import { TipoColectivo } from "../../domain/TipoColectivo.js"
import {PerfilNotFoundError} from "../../domain/errors/PerfilErrors.js"
import { Perfil } from "../../domain/Perfil.js"
import { Habilidad } from "../../domain/Habilidad.js"

// Para el bloque anotarColaborador (comentado más abajo):
// import { jest } from "@jest/globals"   // sumar jest al import de arriba
// import { HabilidadNoCumpleError } from "../../domain/errors/HabilidadNoCumpleError.js"
// import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js"

const colectivo = new Colectivo({ nombre: "col1", descripcion: "Un colectivo", tipo: new TipoColectivo({ nombre: "FUNDACION" }) })

const datosValidos = (overrides = {}) => ({
  titulo: "Desarrollo Web",
  descripcion: "Ayuda con el sitio institucional",
  colectivo: colectivo,
  enlaceSistemaEnFuncionamiento: "https://ejemplo.com/sistema",
  enlaceCodigoFuente: "https://github.com/ejemplo/repo",
  fechaLimite: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  ...overrides,
})

// const crearPersona = ({ tieneHabilidad = true } = {}) => {
//   const persona = new PersonaColaboradora({ id: "persona1", nombre: "Ana", apellido: "Pérez" })
//   persona.poseeAlgunaHabilidad = jest.fn(() => tieneHabilidad)
//   persona._agregarColaboracion = jest.fn()
//   return persona
// }

describe("Proyecto", () => {
  describe("validaciones de creación", () => {
    it("lanza DomainError si falta el título", () => {
      expect(() => new Proyecto(datosValidos({ titulo: undefined }))).toThrow(ProyectoMissingFieldError)
    })

    it("lanza DomainError si falta la descripción", () => {
      expect(() => new Proyecto(datosValidos({ descripcion: undefined }))).toThrow(ProyectoMissingFieldError)
    })

    it("lanza DomainError si no se provee un colectivo", () => {
      expect(() => new Proyecto(datosValidos({ colectivo: undefined }))).toThrow(ProyectoMissingFieldError)
    })

    it("lanza DomainError si falta el enlace del sistema en funcionamiento", () => {
      expect(() => new Proyecto(datosValidos({ enlaceSistemaEnFuncionamiento: undefined }))).toThrow(ProyectoMissingFieldError)
    })

    it("lanza DomainError si falta el enlace del código fuente", () => {
      expect(() => new Proyecto(datosValidos({ enlaceCodigoFuente: undefined }))).toThrow(ProyectoMissingFieldError)
    })

    it("lanza DomainError si falta la fecha límite", () => {
      expect(() => new Proyecto(datosValidos({ fechaLimite: undefined }))).toThrow(ProyectoMissingFieldError)
    })

    it("lanza DomainError si la fecha límite no es una fecha válida", () => {
      expect(() => new Proyecto(datosValidos({ fechaLimite: "no-es-una-fecha" }))).toThrow(ProyectoMissingFieldError)
    })

    it("lanza DomainError si la fecha límite es anterior a la fecha actual", () => {
      const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000)
      expect(() => new Proyecto(datosValidos({ fechaLimite: ayer }))).toThrow(ProyectoFechaLimiteInvalidaError)
    })
  })

  describe("creación válida", () => {
    it("crea el proyecto con estado PUBLICADO y sin fecha de cierre", () => {
      const proyecto = new Proyecto(datosValidos())

      expect(proyecto.estado).toBe(EstadoProyecto.PUBLICADO)
      expect(proyecto.fechaCierre).toBeNull()
      expect(proyecto.fechaAlta).toBeInstanceOf(Date)
      expect(proyecto.colaboraciones).toEqual([])
      expect(proyecto.perfiles).toEqual([])
      expect(proyecto.hitos).toEqual([])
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

  describe("agregarPerfil", () => {
    it("lanza DomainError si no recibe una instancia de Perfil", () => {
      const proyecto = new Proyecto(datosValidos())

      expect(() => proyecto.agregarPerfil({})).toThrow(DomainError)
    })
  })

  describe("agregarHito", () => {
    it("lanza DomainError si no recibe una instancia de Hito", () => {
      const proyecto = new Proyecto(datosValidos())

      expect(() => proyecto.agregarHito({})).toThrow(DomainError)
    })
  })

  describe("obtenerPerfilPorId", () => {
    let proyecto
    let perfil

    beforeEach(() => {
      proyecto = new Proyecto(datosValidos())
      perfil = new Perfil({
        nombre: "Tester",
        descripcion: "Tests end-to-end",
        unidadCompromiso: "HORAS_MENSUALES",
        cantidadHoras: 5,
        modalidadesColaboracion: ["GRATUITA"],
        habilidadesRequeridas: [new Habilidad({ titulo: "Testing E2E", codigo: "cypress", descripcion: "Testing con Cypress" })],
        proyecto,
      })
      proyecto.agregarPerfil(perfil)
    })

    it("devuelve el perfil cuando existe", () => {
      expect(proyecto.obtenerPerfilPorId(perfil.id)).toBe(perfil)
    })

    it("lanza PerfilNotFoundError si el perfil no existe", () => {
      expect(() => proyecto.obtenerPerfilPorId("no-existe")).toThrow(PerfilNotFoundError)
    })

    it("lanza PerfilNotFoundError si el proyecto no tiene perfiles", () => {
      const proyectoSinPerfiles = new Proyecto(datosValidos())

      expect(() => proyectoSinPerfiles.obtenerPerfilPorId(perfil.id)).toThrow(PerfilNotFoundError)
    })
  })

  // Lógica a modificar con nuevo dominio (anotarColaborador está comentado en Proyecto.js)
  // TODO: "habilidadesRequeridas" ya no existe en el constructor; reemplazar según cómo quede la nueva lógica (¿perfiles?)
  //
  // describe("anotarColaborador", () => {
  //   it("lanza ProyectoCerradoError si el proyecto está cerrado", () => {
  //     const proyecto = new Proyecto(datosValidos())
  //     proyecto.cerrar()
  //     const persona = crearPersona()
  //
  //     expect(() => proyecto.anotarColaborador(persona)).toThrow(ProyectoCerradoError)
  //   })
  //
  //   it("lanza HabilidadNoCumpleError si la persona no cumple ninguna habilidad requerida", () => {
  //     const proyecto = new Proyecto(datosValidos({ habilidadesRequeridas: [{ id: "h1" }] }))
  //     const persona = crearPersona({ tieneHabilidad: false })
  //
  //     expect(() => proyecto.anotarColaborador(persona)).toThrow(HabilidadNoCumpleError)
  //   })
  //
  //   it("prioriza el error de cierre por sobre el de habilidad cuando ambas condiciones fallan", () => {
  //     const proyecto = new Proyecto(datosValidos({ habilidadesRequeridas: [{ id: "h1" }] }))
  //     proyecto.cerrar()
  //     const persona = crearPersona({ tieneHabilidad: false })
  //
  //     expect(() => proyecto.anotarColaborador(persona)).toThrow(ProyectoCerradoError)
  //   })
  //
  //   it("crea la colaboración cuando el proyecto está abierto y la persona cumple los requisitos", () => {
  //     const proyecto = new Proyecto(datosValidos())
  //     const persona = crearPersona()
  //
  //     const colaboracion = proyecto.anotarColaborador(persona)
  //
  //     expect(colaboracion.proyecto).toBe(proyecto)
  //     expect(colaboracion.personaColaboradora).toBe(persona)
  //     expect(colaboracion.fechaInscripcion).toBeInstanceOf(Date)
  //   })
  //
  //   it("agrega la colaboración a la lista de colaboraciones del proyecto", () => {
  //     const proyecto = new Proyecto(datosValidos())
  //     const persona = crearPersona()
  //
  //     proyecto.anotarColaborador(persona)
  //
  //     expect(proyecto.colaboraciones).toHaveLength(1)
  //   })
  //
  //   it("sincroniza la colaboración también del lado de la persona colaboradora", () => {
  //     const proyecto = new Proyecto(datosValidos())
  //     const persona = crearPersona()
  //
  //     const colaboracion = proyecto.anotarColaborador(persona)
  //
  //     expect(persona._agregarColaboracion).toHaveBeenCalledWith(colaboracion)
  //   })
  //
  //   it("permite anotar a varias personas colaboradoras distintas", () => {
  //     const proyecto = new Proyecto(datosValidos())
  //     const persona1 = crearPersona()
  //     const persona2 = crearPersona()
  //
  //     proyecto.anotarColaborador(persona1)
  //     proyecto.anotarColaborador(persona2)
  //
  //     expect(proyecto.colaboraciones).toHaveLength(2)
  //   })
  // })
})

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
import { Colaboracion } from "../../domain/Colaboracion.js"
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js"
import { HabilidadNoCumpleError } from "../../domain/errors/HabilidadNoCumpleError.js"
import { jest } from "@jest/globals"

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

const crearPersona = ({ id = "persona1", cumple = true } = {}) => {
  const persona = new PersonaColaboradora({ id, nombre: "Ana", apellido: "Pérez" })
  persona.poseeTodasLasHabilidades = jest.fn(() => cumple)
  persona._agregarColaboracion = jest.fn()
  return persona
}

const habilidadRequerida = new Habilidad({
  codigo: "cypress",
  titulo: "Cypress",
  descripcion: "Testing E2E con Cypress",
})

const proyectoConPerfil = () => {
  const proyecto = new Proyecto(datosValidos())
  proyecto.agregarPerfil(new Perfil({
    nombre: "Tester",
    descripcion: "Testing E2E",
    unidadCompromiso: "HORAS_MENSUALES",
    cantidadHoras: 5,
    modalidadesColaboracion: ["GRATUITA"],
    habilidadesRequeridas: [habilidadRequerida],
    proyecto,
  }))
  return proyecto
}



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

  describe("configuración de búsqueda", () => {
    it("abre la búsqueda por defecto sin vencimiento", () => {
      const proyecto = new Proyecto(datosValidos())

      expect(proyecto.busquedaAbierta).toBe(true)
      expect(proyecto.busquedaAbiertaHasta).toBeNull()
      expect(proyecto.estaBusquedaAbierta()).toBe(true)
    })

    it.each([null, 1, "true"])("rechaza busquedaAbierta inválida: %p", busquedaAbierta => {
      expect(() => new Proyecto(datosValidos({ busquedaAbierta }))).toThrow(DomainError)
    })

    it.each([new Date(NaN), "fecha-inválida", "", false, 0, {}])("rechaza un vencimiento inválido: %p", busquedaAbiertaHasta => {
      expect(() => new Proyecto(datosValidos({ busquedaAbiertaHasta }))).toThrow(DomainError)
    })

    it("admite fechas y convierte fechas de texto", () => {
      const fecha = new Date("2030-06-01T12:00:00.000Z")
      const conFecha = new Proyecto(datosValidos({ busquedaAbiertaHasta: fecha }))
      const conTexto = new Proyecto(datosValidos({ busquedaAbiertaHasta: fecha.toISOString() }))

      expect(conFecha.busquedaAbiertaHasta).toEqual(fecha)
      expect(conTexto.busquedaAbiertaHasta).toEqual(fecha)
    })

    it("mantiene cerrada una búsqueda deshabilitada aunque no haya vencido", () => {
      const proyecto = new Proyecto(datosValidos({
        busquedaAbierta: false, busquedaAbiertaHasta: new Date("2030-06-01"),
      }))

      expect(proyecto.estaBusquedaAbierta(new Date("2030-05-01"))).toBe(false)
    })

    it("considera vencida la búsqueda desde el instante límite sin cerrar el proyecto", () => {
      const fecha = new Date("2030-06-01T12:00:00.000Z")
      const proyecto = new Proyecto(datosValidos({ busquedaAbiertaHasta: fecha }))

      expect(proyecto.estaBusquedaAbierta(new Date(fecha.getTime() - 1))).toBe(true)
      expect(proyecto.estaBusquedaAbierta(fecha)).toBe(false)
      expect(proyecto.estaBusquedaAbierta(new Date(fecha.getTime() + 1))).toBe(false)
      expect(proyecto.estaCerrado()).toBe(false)
    })

    it("considera cerrada la búsqueda cuando se cierra el proyecto", () => {
      const proyecto = new Proyecto(datosValidos())
      proyecto.cerrar()

      expect(proyecto.estaBusquedaAbierta()).toBe(false)
    })
  })

  describe("reconstrucción de la búsqueda", () => {
    it("reconstruye una búsqueda abierta sin vencimiento", () => {
      const proyecto = Proyecto.reconstruir({
        ...datosValidos(), estado: EstadoProyecto.PUBLICADO,
        busquedaAbierta: true, busquedaAbiertaHasta: null,
      })

      expect(proyecto.busquedaAbierta).toBe(true)
      expect(proyecto.busquedaAbiertaHasta).toBeNull()
      expect(proyecto.estaBusquedaAbierta()).toBe(true)
    })

    it("conserva una búsqueda deshabilitada y su vencimiento", () => {
      const fecha = new Date("2030-06-01")
      const proyecto = Proyecto.reconstruir({
        ...datosValidos(), estado: EstadoProyecto.PUBLICADO,
        busquedaAbierta: false, busquedaAbiertaHasta: fecha,
      })

      expect(proyecto.busquedaAbierta).toBe(false)
      expect(proyecto.busquedaAbiertaHasta).toEqual(fecha)
      expect(proyecto.estaBusquedaAbierta(new Date("2030-05-01"))).toBe(false)
    })

    it("recupera proyectos con búsqueda y fecha límite vencidas", () => {
      const fechaLimite = new Date("2020-01-01")
      const proyecto = Proyecto.reconstruir({
        ...datosValidos(), estado: EstadoProyecto.PUBLICADO, fechaLimite,
        busquedaAbierta: true, busquedaAbiertaHasta: "2020-02-01T00:00:00.000Z",
      })

      expect(proyecto.fechaLimite).toEqual(fechaLimite)
      expect(proyecto.busquedaAbiertaHasta).toEqual(new Date("2020-02-01T00:00:00.000Z"))
      expect(proyecto.estaBusquedaAbierta(new Date("2020-03-01"))).toBe(false)
    })

    it("mantiene cerrada la búsqueda de un proyecto reconstruido como cerrado", () => {
      const proyecto = Proyecto.reconstruir({
        ...datosValidos(), estado: EstadoProyecto.CERRADO,
        busquedaAbierta: true, busquedaAbiertaHasta: null,
      })

      expect(proyecto.estaBusquedaAbierta()).toBe(false)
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

  describe("anotarColaborador", () => {
    it("lanza ProyectoCerradoError si el proyecto está cerrado", () => {
      const proyecto = proyectoConPerfil()
      proyecto.cerrar()
      expect(() => proyecto.anotarColaborador(crearPersona())).toThrow(ProyectoCerradoError)
    })

    it("lanza HabilidadNoCumpleError si la persona no cumple ningún perfil", () => {
      const proyecto = proyectoConPerfil()
      expect(() => proyecto.anotarColaborador(crearPersona({ cumple: false }))).toThrow(HabilidadNoCumpleError)
    })

    it("prioriza el error de cierre sobre el de habilidad", () => {
      const proyecto = proyectoConPerfil()
      proyecto.cerrar()
      expect(() => proyecto.anotarColaborador(crearPersona({ cumple: false }))).toThrow(ProyectoCerradoError)
    })

    it("permite anotarse si el proyecto no tiene perfiles", () => {
      const proyecto = new Proyecto(datosValidos())
      expect(() => proyecto.anotarColaborador(crearPersona({ cumple: false }))).not.toThrow()
    })

    it("crea la colaboración y la sincroniza en proyecto y persona", () => {
      const proyecto = proyectoConPerfil()
      const persona = crearPersona()

      const colaboracion = proyecto.anotarColaborador(persona)

      expect(colaboracion).toBeInstanceOf(Colaboracion)
      expect(colaboracion.proyecto).toBe(proyecto)
      expect(colaboracion.personaColaboradora).toBe(persona)
      expect(proyecto.colaboraciones).toContain(colaboracion)
      expect(persona._agregarColaboracion).toHaveBeenCalledWith(colaboracion)
    })

    it("es pública por defecto y anónima si se indica", () => {
      const proyecto = proyectoConPerfil()
      expect(proyecto.anotarColaborador(crearPersona({ id: "p1" })).esAnonima).toBe(false)
      expect(proyecto.anotarColaborador(crearPersona({ id: "p2" }), { esAnonima: true }).esAnonima).toBe(true)
    })


})

})

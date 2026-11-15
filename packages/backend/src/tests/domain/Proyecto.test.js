import { Proyecto } from "../../domain/Proyecto.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { ProyectoCerradoError,ProyectoMissingFieldError,ProyectoFechaLimiteInvalidaError,ProyectoFechaFinBusquedaInvalidaError } from "../../domain/errors/ProyectoErrors.js"
import { EstadoProyecto } from "../../domain/enums/EstadoProyecto.js"
import { describe, it, expect } from "@jest/globals"
import { Colectivo } from "../../domain/Colectivo.js"
import { TipoColectivo } from "../../domain/TipoColectivo.js"
import {PerfilNotFoundError} from "../../domain/errors/PerfilErrors.js"
import { Perfil } from "../../domain/Perfil.js"
import { Habilidad } from "../../domain/Habilidad.js"
import { Hito } from "../../domain/Hito.js"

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

describe("Proyecto", () => {
  describe("actualizarDatosGenerales", () => {
    it("actualiza únicamente los datos indicados y conserva relaciones, fechas y avance", () => {
      const proyecto = new Proyecto(datosValidos())
      proyecto.agregarHito(new Hito({ proyecto, descripcion: "Primera entrega", porcentajeConcrecion: 25 }))
      proyecto.cerrar()
      const anterior = { ...proyecto }
      const cambios = proyecto.actualizarDatosGenerales({ titulo: "  Nuevo título  ", enlaceCodigoFuente: " https://example.org/nuevo " })
      expect(cambios).toEqual({ titulo: "Nuevo título", enlaceCodigoFuente: "https://example.org/nuevo" })
      expect(proyecto).toMatchObject({ ...anterior, ...cambios })
      expect(proyecto.hitos).toBe(anterior.hitos)
      expect(proyecto.perfiles).toBe(anterior.perfiles)
      expect(proyecto.obtenerPorcentajeAvance()).toBe(25)
    })

    it.each([
      {}, { titulo: "  " }, { titulo: "ab" }, { descripcion: "Corta" },
      { titulo: null }, { enlaceCodigoFuente: "javascript:alert(1)" },
      { enlaceSistemaEnFuncionamiento: "ftp://example.org" }, { enlaceCodigoFuente: null },
    ])("rechaza cambios inválidos sin modificar datos: %p", datos => {
      const proyecto = new Proyecto(datosValidos())
      const anterior = { ...proyecto }
      expect(() => proyecto.actualizarDatosGenerales(datos)).toThrow(DomainError)
      expect(proyecto).toMatchObject(anterior)
    })

    it("no aplica el título si otro campo es inválido", () => {
      const proyecto = new Proyecto(datosValidos())
      expect(() => proyecto.actualizarDatosGenerales({ titulo: "Otro título", enlaceCodigoFuente: "no es una URL" })).toThrow(DomainError)
      expect(proyecto.titulo).toBe("Desarrollo Web")
    })
  })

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

    it.each([undefined, null])("permite crear sin enlaces y sin perfiles: %p", ausencia => {
      const proyecto = new Proyecto(datosValidos({ enlaceSistemaEnFuncionamiento: ausencia, enlaceCodigoFuente: ausencia }))
      expect(proyecto.enlaceSistemaEnFuncionamiento).toBeNull()
      expect(proyecto.enlaceCodigoFuente).toBeNull()
      expect(proyecto.perfiles).toEqual([])
      expect(proyecto.obtenerPorcentajeAvance()).toBeNull()
    })

    it.each(["", " ", "no es una URL", "ftp://example.com", "javascript:alert(1)", 42])("rechaza un enlace informado inválido: %p", enlace => {
      expect(() => new Proyecto(datosValidos({ enlaceCodigoFuente: enlace }))).toThrow(DomainError)
      expect(() => new Proyecto(datosValidos({ enlaceSistemaEnFuncionamiento: enlace }))).toThrow(DomainError)
    })

    it("recorta enlaces válidos y permite agregar uno a un proyecto sin enlaces", () => {
      const proyecto = new Proyecto(datosValidos({ enlaceSistemaEnFuncionamiento: null, enlaceCodigoFuente: ' https://example.com/codigo ' }))
      expect(proyecto.enlaceCodigoFuente).toBe('https://example.com/codigo')
      proyecto.actualizarDatosGenerales({ enlaceSistemaEnFuncionamiento: 'https://example.com/sistema' })
      expect(proyecto.enlaceSistemaEnFuncionamiento).toBe('https://example.com/sistema')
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
      expect(proyecto).not.toHaveProperty("colaboraciones")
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

    it("rechaza un vencimiento de búsqueda que no es futuro", () => {
      const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000)
      expect(() => new Proyecto(datosValidos({ busquedaAbiertaHasta: ayer }))).toThrow(ProyectoFechaFinBusquedaInvalidaError)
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

  describe("obtenerPorcentajeAvance", () => {
    const agregar = (proyecto, fecha, porcentajeConcrecion) => proyecto.agregarHito(new Hito({
      proyecto, fecha: new Date(fecha), porcentajeConcrecion, descripcion: "Avance registrado",
    }))

    it("devuelve null sin hitos, incluso si el proyecto está cerrado", () => {
      const proyecto = new Proyecto(datosValidos())
      expect(proyecto.obtenerPorcentajeAvance()).toBeNull()
      proyecto.cerrar()
      expect(proyecto.obtenerPorcentajeAvance()).toBeNull()
    })

    it("usa la fecha más reciente sin sumar, promediar ni tomar el máximo, y conserva el historial", () => {
      const proyecto = new Proyecto(datosValidos())
      agregar(proyecto, "2026-03-01", 40)
      agregar(proyecto, "2026-01-01", 80)
      agregar(proyecto, "2026-02-01", 60)
      const orden = [...proyecto.hitos]

      expect(proyecto.obtenerPorcentajeAvance()).toBe(40)
      expect(proyecto.hitos).toEqual(orden)
      proyecto.cerrar()
      expect(proyecto.obtenerPorcentajeAvance()).toBe(40)
    })

    it("a igual fecha prevalece el último incorporado", () => {
      const proyecto = new Proyecto(datosValidos())
      agregar(proyecto, "2026-01-01", 50)
      agregar(proyecto, "2026-01-01", 25)
      expect(proyecto.obtenerPorcentajeAvance()).toBe(25)
    })

    it("distingue un cero explícito de la ausencia de avances", () => {
      const proyecto = new Proyecto(datosValidos())
      agregar(proyecto, "2026-01-01", 30)
      agregar(proyecto, "2026-02-01", 0)
      expect(proyecto.obtenerPorcentajeAvance()).toBe(0)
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

})

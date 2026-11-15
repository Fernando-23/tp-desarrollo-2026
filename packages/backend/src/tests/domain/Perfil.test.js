import { Perfil } from "../../domain/Perfil.js"
import { Proyecto } from "../../domain/Proyecto.js"
import { Colectivo } from "../../domain/Colectivo.js"
import { TipoColectivo } from "../../domain/TipoColectivo.js"
import { Habilidad } from "../../domain/Habilidad.js"
import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js"
import { UnidadCompromiso } from "../../domain/enums/UnidadCompromiso.js"
import { ModalidadColaboracion } from "../../domain/enums/ModalidadColaboracion.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { describe, it, expect, jest } from "@jest/globals"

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

const unidadValida = Object.values(UnidadCompromiso)[0]
const modalidadValida = Object.values(ModalidadColaboracion)[0]
const otraModalidad = Object.values(ModalidadColaboracion)[1] ?? modalidadValida

const habilidadFake = codigo => ({
  codigo: codigo,
  id: codigo,
  titulo: `Habilidad ${codigo}`,
  descripcion: `Descripción de la habilidad ${codigo}`,
})

const habilidadValida = () => new Habilidad({
  titulo: "Testing E2E",
  codigo: "cypress",
  descripcion: "Testing end-to-end con Cypress",
})

const datosValidos = () => ({
  nombre: "Desarrollador frontend",
  descripcion: "Perfil para desarrollo de interfaces",
  unidadCompromiso: unidadValida,
  cantidadHoras: 10,
  modalidadesColaboracion: [modalidadValida],
  habilidadesRequeridas: [habilidadValida()],
  proyecto,
})

describe("Perfil", () => {
  describe("validaciones de creación", () => {
    it("lanza DomainError si falta el nombre", () => {
      expect(() => new Perfil({ ...datosValidos(), nombre: undefined })).toThrow(DomainError)
      expect(() => new Perfil({ ...datosValidos(), nombre: "" })).toThrow(DomainError)
      expect(() => new Perfil({ ...datosValidos(), nombre: null })).toThrow(DomainError)
    })

    it("lanza DomainError si falta la descripcion", () => {
      expect(() => new Perfil({ ...datosValidos(), descripcion: undefined })).toThrow(DomainError)
      expect(() => new Perfil({ ...datosValidos(), descripcion: "" })).toThrow(DomainError)
      expect(() => new Perfil({ ...datosValidos(), descripcion: null })).toThrow(DomainError)
    })

    it("lanza DomainError si la unidad de compromiso es inválida", () => {
      expect(() => new Perfil({ ...datosValidos(), unidadCompromiso: "INEXISTENTE" })).toThrow(DomainError)
      expect(() => new Perfil({ ...datosValidos(), unidadCompromiso: "INEXISTENTE" })).toThrow("Unidad de compromiso inválida: INEXISTENTE")
    })

    it("lanza DomainError si falta la unidad de compromiso", () => {
      expect(() => new Perfil({ ...datosValidos(), unidadCompromiso: undefined })).toThrow(DomainError)
    })

    it("lanza DomainError si modalidadesColaboracion no es un array", () => {
      expect(() => new Perfil({ ...datosValidos(), modalidadesColaboracion: undefined })).toThrow("Debe indicarse al menos una modalidad de colaboración válida")
      expect(() => new Perfil({ ...datosValidos(), modalidadesColaboracion: modalidadValida })).toThrow(DomainError)
    })

    it("lanza DomainError si modalidadesColaboracion está vacío", () => {
      expect(() => new Perfil({ ...datosValidos(), modalidadesColaboracion: [] })).toThrow("Debe indicarse al menos una modalidad de colaboración válida")
    })

    it("lanza DomainError si alguna modalidad es inválida", () => {
      expect(() => new Perfil({ ...datosValidos(), modalidadesColaboracion: [modalidadValida, "INEXISTENTE"] })).toThrow("Debe indicarse al menos una modalidad de colaboración válida")
    })

    it("lanza DomainError si cantidadHoras no es un entero positivo", () => {
      expect(() => new Perfil({ ...datosValidos(), cantidadHoras: 0 })).toThrow("La cantidad de horas debe ser un entero positivo")
      expect(() => new Perfil({ ...datosValidos(), cantidadHoras: -5 })).toThrow(DomainError)
      expect(() => new Perfil({ ...datosValidos(), cantidadHoras: 2.5 })).toThrow(DomainError)
      expect(() => new Perfil({ ...datosValidos(), cantidadHoras: "10" })).toThrow(DomainError)
      expect(() => new Perfil({ ...datosValidos(), cantidadHoras: undefined })).toThrow(DomainError)
    })

    it("lanza DomainError si el proyecto no es instancia de Proyecto", () => {
      expect(() => new Perfil({ ...datosValidos(), proyecto: { id: "pr1" } })).toThrow("El proyecto debe ser una instancia de Proyecto")
      expect(() => new Perfil({ ...datosValidos(), proyecto: undefined })).toThrow(DomainError)
    })

    it("lanza DomainError si no tiene habilidades requeridas", () => {
      expect(() => new Perfil({ ...datosValidos(), habilidadesRequeridas: [] }))
        .toThrow("El perfil debe tener al menos una habilidad requerida")
    })

    it("lanza DomainError si las habilidades requeridas son null", () => {
      expect(() => new Perfil({ ...datosValidos(), habilidadesRequeridas: null })).toThrow(DomainError)
    })

    it("lanza DomainError si las habilidades opcionales son null", () => {
      expect(() => new Perfil({ ...datosValidos(), habilidadesOpcionales: null }))
        .toThrow("Las habilidades opcionales deben ser una lista")
    })

  })

  describe("creación válida", () => {
    it("crea el perfil con los datos provistos", () => {
      const perfil = new Perfil(datosValidos())

      expect(perfil.nombre).toBe("Desarrollador frontend")
      expect(perfil.descripcion).toBe("Perfil para desarrollo de interfaces")
      expect(perfil.unidadCompromiso).toBe(unidadValida)
      expect(perfil.cantidadHoras).toBe(10)
      expect(perfil.modalidadesColaboracion).toEqual([modalidadValida])
      expect(perfil.proyecto).toBe(proyecto)
    })

    it("asigna lista vacía por defecto a las habilidades opcionales", () => {
      const perfil = new Perfil(datosValidos())

      expect(perfil.habilidadesOpcionales).toEqual([])
    })

    it("genera un id automáticamente si no se provee", () => {
      const perfil = new Perfil(datosValidos())
      expect(perfil.id).toBeDefined()
      expect(typeof perfil.id).toBe("string")
    })

    it("usa el id provisto en lugar de generar uno nuevo", () => {
      const perfil = new Perfil({ ...datosValidos(), id: "perfil-1" })
      expect(perfil.id).toBe("perfil-1")
    })

    it("convierte las habilidades planas en instancias de Habilidad", () => {
      const perfil = new Perfil({
        ...datosValidos(),
        habilidadesRequeridas: [habilidadFake("h1")],
        habilidadesOpcionales: [habilidadFake("h2")],
      })

      expect(perfil.habilidadesRequeridas[0]).toBeInstanceOf(Habilidad)
      expect(perfil.habilidadesOpcionales[0]).toBeInstanceOf(Habilidad)
    })

    it("conserva las instancias de Habilidad que ya recibe", () => {
      const habilidad = new Habilidad(habilidadFake("h1"))

      const perfil = new Perfil({ ...datosValidos(), habilidadesRequeridas: [habilidad] })

      expect(perfil.habilidadesRequeridas[0]).toBe(habilidad)
    })

    it("lanza DomainError si una habilidad plana es inválida", () => {
      expect(() => new Perfil({ ...datosValidos(), habilidadesRequeridas: [{ id: "h1" }] })).toThrow(DomainError)
    })
  })

  describe("límite de colaboraciones", () => {
    it("no limita colaboraciones cuando se omite el límite o se indica null", () => {
      expect(new Perfil(datosValidos()).limiteColaboraciones).toBeNull()
      expect(new Perfil({ ...datosValidos(), limiteColaboraciones: null }).limiteColaboraciones).toBeNull()
    })

    it("permite configurar un límite positivo", () => {
      const perfil = new Perfil({ ...datosValidos(), limiteColaboraciones: 2 })

      expect(perfil.limiteColaboraciones).toBe(2)
    })

    it.each([0, -1, 1.5, "2", false, NaN, Infinity])("rechaza un límite inválido al crear: %p", limiteColaboraciones => {
      expect(() => new Perfil({ ...datosValidos(), limiteColaboraciones })).toThrow(DomainError)
    })

    it("permite modificar el límite, conservarlo al omitirlo y quitarlo con null", () => {
      const perfil = new Perfil(datosValidos())

      perfil.actualizar({ limiteColaboraciones: 2 })
      expect(perfil.limiteColaboraciones).toBe(2)
      perfil.actualizar({ descripcion: "Nueva descripción del perfil" })
      expect(perfil.limiteColaboraciones).toBe(2)
      perfil.actualizar({ limiteColaboraciones: undefined })
      expect(perfil.limiteColaboraciones).toBe(2)
      perfil.actualizar({ limiteColaboraciones: 3 })
      expect(perfil.limiteColaboraciones).toBe(3)
      perfil.actualizar({ limiteColaboraciones: null })
      expect(perfil.limiteColaboraciones).toBeNull()
    })

    it.each([0, -1, 1.5, "2", false, NaN, Infinity])("rechaza una actualización inválida sin cambiar otros datos: %p", limiteColaboraciones => {
      const perfil = new Perfil({ ...datosValidos(), limiteColaboraciones: 2 })
      const nombreOriginal = perfil.nombre

      expect(() => perfil.actualizar({ nombre: "Otro nombre", limiteColaboraciones })).toThrow(DomainError)
      expect(perfil.limiteColaboraciones).toBe(2)
      expect(perfil.nombre).toBe(nombreOriginal)
    })
  })

  describe("agregarModalidadColaboracion", () => {
    it("agrega una modalidad válida a la lista de modalidades", () => {
      const perfil = new Perfil(datosValidos())

      perfil.agregarModalidadColaboracion(otraModalidad)

      expect(perfil.modalidadesColaboracion).toContain(otraModalidad)
    })

    it("no modifica las habilidades requeridas", () => {
      const perfil = new Perfil(datosValidos())

      const requeridasAntes = [...perfil.habilidadesRequeridas]
      perfil.agregarModalidadColaboracion(otraModalidad)
      expect(perfil.habilidadesRequeridas).toEqual(requeridasAntes)
    })

    it("lanza DomainError si la modalidad es inválida", () => {
      const perfil = new Perfil(datosValidos())

      expect(() => perfil.agregarModalidadColaboracion("INEXISTENTE")).toThrow(DomainError)
      expect(() => perfil.agregarModalidadColaboracion("INEXISTENTE")).toThrow("La modalidad de colaboración debe ser un tipo de modalidad válido")
    })

    it("no modifica la lista si la modalidad es inválida", () => {
      const perfil = new Perfil(datosValidos())

      expect(() => perfil.agregarModalidadColaboracion("INEXISTENTE")).toThrow()

      expect(perfil.modalidadesColaboracion).toEqual([modalidadValida])
    })
  })

  describe("agregarHabilidadRequerida", () => {
    it("agrega una habilidad a la lista de habilidades requeridas", () => {
      const perfil = new Perfil(datosValidos())
      const habilidad = new Habilidad(habilidadFake("h1"))

      const cantidadAntes = perfil.habilidadesRequeridas.length
      perfil.agregarHabilidadRequerida(habilidad)
      expect(perfil.habilidadesRequeridas).toHaveLength(cantidadAntes + 1)
      expect(perfil.habilidadesRequeridas.at(-1)).toBe(habilidad)
    })

    it("lanza DomainError si no recibe una instancia de Habilidad", () => {
      const perfil = new Perfil(datosValidos())

      expect(() => perfil.agregarHabilidadRequerida(habilidadFake("h1"))).toThrow(DomainError)
      expect(() => perfil.agregarHabilidadRequerida(habilidadFake("h1"))).toThrow("La habilidad debe ser una instancia de Habilidad")
      expect(() => perfil.agregarHabilidadRequerida(null)).toThrow(DomainError)
    })

    it("no modifica la lista si la habilidad es inválida", () => {
      const perfil = new Perfil(datosValidos())

      const requeridasAntes = [...perfil.habilidadesRequeridas]
      expect(() => perfil.agregarHabilidadRequerida({})).toThrow()
      expect(perfil.habilidadesRequeridas).toEqual(requeridasAntes)
    })
  })

  describe("agregarHabilidadOpcional", () => {
    it("agrega una habilidad a la lista de habilidades opcionales", () => {
      const perfil = new Perfil(datosValidos())
      const habilidad = new Habilidad(habilidadFake("h1"))

      perfil.agregarHabilidadOpcional(habilidad)

      expect(perfil.habilidadesOpcionales).toHaveLength(1)
      expect(perfil.habilidadesOpcionales[0]).toBe(habilidad)
    })

    it("lanza DomainError si no recibe una instancia de Habilidad", () => {
      const perfil = new Perfil(datosValidos())

      expect(() => perfil.agregarHabilidadOpcional(habilidadFake("h1"))).toThrow(DomainError)
      expect(() => perfil.agregarHabilidadOpcional(habilidadFake("h1"))).toThrow("La habilidad debe ser una instancia de Habilidad")
      expect(() => perfil.agregarHabilidadOpcional(null)).toThrow(DomainError)
    })

    it("no modifica la lista si la habilidad es inválida", () => {
      const perfil = new Perfil(datosValidos())

      expect(() => perfil.agregarHabilidadOpcional({})).toThrow()

      expect(perfil.habilidadesOpcionales).toEqual([])
    })

    it("no afecta las habilidades requeridas", () => {
      const perfil = new Perfil(datosValidos())

      const requeridasAntes = [...perfil.habilidadesRequeridas]
      perfil.agregarHabilidadOpcional(new Habilidad(habilidadFake("h1")))
      expect(perfil.habilidadesRequeridas).toEqual(requeridasAntes)
    })
  })

  describe("obtenerCuposDisponibles", () => {
    it("cuenta aceptadas públicas y anónimas, ignora pendientes y rechazadas y libera las bajas", () => {
      const perfil = new Perfil({ ...datosValidos(), limiteColaboraciones: 3 })
      const persona = () => new PersonaColaboradora({ nombreFantasia: "Nube", habilidades: [habilidadValida()] })
      expect(perfil.obtenerCuposDisponibles()).toBe(3)
      perfil.postular(persona()).aceptar()
      expect(perfil.obtenerCuposDisponibles()).toBe(2)
      perfil.postular(persona(), { esAnonima: true }).aceptar()
      perfil.postular(persona())
      perfil.postular(persona()).rechazar()
      expect(perfil.obtenerCuposDisponibles()).toBe(1)
      const tercera = perfil.postular(persona()).aceptar()
      expect(perfil.obtenerCuposDisponibles()).toBe(0)
      tercera.darDeBaja("COLECTIVO")
      expect(perfil.obtenerCuposDisponibles()).toBe(1)
    })

    it("devuelve null si no hay límite, incluso con aceptadas", () => {
      const perfil = new Perfil(datosValidos())
      expect(perfil.obtenerCuposDisponibles()).toBeNull()
      perfil.postular(new PersonaColaboradora({ nombreFantasia: "Nube", habilidades: [habilidadValida()] })).aceptar()
      expect(perfil.obtenerCuposDisponibles()).toBeNull()
    })

    it("no muestra cupos negativos ante datos históricos que excedan el límite", () => {
      const perfil = new Perfil({ ...datosValidos(), limiteColaboraciones: 1 })
      perfil.postulaciones = [{ estado: "ACEPTADA" }, { estado: "ACEPTADA" }]
      expect(perfil.obtenerCuposDisponibles()).toBe(0)
    })
  })

  describe("postulaciones repetidas", () => {
    const nuevaPersona = () => new PersonaColaboradora({ nombreFantasia: "Nube", habilidades: [habilidadValida()] })

    it("rechaza otra postulación de la misma persona mientras la anterior está pendiente o aceptada", () => {
      const perfil = new Perfil(datosValidos())
      const persona = nuevaPersona()
      const primera = perfil.postular(persona)

      expect(() => perfil.postular(persona, { esAnonima: true })).toThrow("Ya tenés una postulación pendiente o aceptada")
      primera.aceptar()
      expect(() => perfil.postular(persona)).toThrow("Ya tenés una postulación pendiente o aceptada")
      expect(perfil.postulaciones).toEqual([primera])
      expect(persona.postulaciones).toEqual([primera])
    })

    it("permite volver a postularse después de un rechazo o de una baja", () => {
      const perfil = new Perfil(datosValidos())
      const persona = nuevaPersona()
      perfil.postular(persona).rechazar()
      perfil.postular(persona).aceptar().darDeBaja("COLECTIVO")

      expect(perfil.postular(persona).estado).toBe("PENDIENTE")
      expect(perfil.postulaciones.map(p => p.estado)).toEqual(["RECHAZADA", "BAJA", "PENDIENTE"])
    })

    it("no impide que otras personas se postulen al mismo perfil", () => {
      const perfil = new Perfil(datosValidos())
      perfil.postular(nuevaPersona()).aceptar()

      expect(perfil.postular(nuevaPersona()).estado).toBe("PENDIENTE")
    })
  })

  describe("calcularCoincidencia", () => {
    const react = new Habilidad(habilidadFake("react"))
    const node = new Habilidad(habilidadFake("node.js"))
    const css = new Habilidad(habilidadFake("css"))
    const crearPerfil = (requeridas = [react, node]) => new Perfil({
      ...datosValidos(), habilidadesRequeridas: requeridas, habilidadesOpcionales: [css],
    })

    it("clasifica coincidencia total sin contar habilidades adicionales u opcionales", () => {
      expect(crearPerfil().calcularCoincidencia({ habilidades: [react, node, css] })).toEqual({
        nivel: "TOTAL", cantidadRequeridas: 2, cantidadCoincidentes: 2, habilidadesFaltantes: [],
      })
    })

    it("clasifica coincidencia parcial e identifica las requeridas faltantes por código", () => {
      const otraInstancia = new Habilidad({ ...habilidadFake("react"), titulo: "Otro título" })
      expect(crearPerfil().calcularCoincidencia({ habilidades: [otraInstancia, css] })).toEqual({
        nivel: "PARCIAL", cantidadRequeridas: 2, cantidadCoincidentes: 1, habilidadesFaltantes: [node],
      })
    })

    it.each([[], [css]].map(habilidades => [habilidades]))("no encuentra coincidencia con habilidades %p", habilidades => {
      expect(crearPerfil().calcularCoincidencia({ habilidades })).toBeNull()
    })

    it("cuenta habilidades distintas sin alterar el perfil ni la persona", () => {
      const perfil = crearPerfil([react, react, node, node])
      const persona = { habilidades: [react, react] }
      expect(perfil.calcularCoincidencia(persona)).toEqual({
        nivel: "PARCIAL", cantidadRequeridas: 2, cantidadCoincidentes: 1, habilidadesFaltantes: [node],
      })
      expect(perfil.habilidadesRequeridas).toEqual([react, react, node, node])
      expect(persona.habilidades).toEqual([react, react])
    })

    it("reutiliza el cálculo y completa requeridas y opcionales cubiertas sin duplicados", () => {
      const perfil = crearPerfil([react, react, node])
      perfil.habilidadesOpcionales = [css, css]
      const persona = { habilidades: [react, react, css, css] }
      const calcular = jest.spyOn(perfil, "calcularCoincidencia")
      expect(perfil.evaluarCompatibilidad(persona)).toEqual({
        nivel: "PARCIAL", cantidadRequeridas: 2, cantidadCoincidentes: 1,
        habilidadesFaltantes: [node], habilidadesCoincidentes: [react],
        habilidadesOpcionalesCoincidentes: [css], cantidadOpcionalesCoincidentes: 1,
      })
      expect(calcular).toHaveBeenCalledWith(persona)
      expect(perfil.habilidadesOpcionales).toEqual([css, css])
      expect(persona.habilidades).toEqual([react, react, css, css])
    })

    it("tener opcionales no cambia TOTAL y permite cero opcionales cubiertas", () => {
      expect(crearPerfil().evaluarCompatibilidad({ habilidades: [react, node] })).toMatchObject({
        nivel: "TOTAL", habilidadesFaltantes: [], habilidadesCoincidentes: [react, node],
        habilidadesOpcionalesCoincidentes: [], cantidadOpcionalesCoincidentes: 0,
      })
    })

    it.each([[], [css]].map(habilidades => [habilidades]))("excluye de la evaluación a quien no tiene requeridas: %p", habilidades => {
      expect(crearPerfil().evaluarCompatibilidad({ habilidades })).toBeNull()
    })
  })

  describe("cumpleRequisitos", () => {
    it("delega en la persona usando las habilidades requeridas", () => {
      const perfil = new Perfil(datosValidos())
      const persona = { poseeTodasLasHabilidades: jest.fn(() => true) }

      expect(perfil.cumpleRequisitos(persona)).toBe(true)
      expect(persona.poseeTodasLasHabilidades).toHaveBeenCalledWith(perfil.habilidadesRequeridas)
    })

    it("devuelve false si la persona no cumple", () => {
      const perfil = new Perfil(datosValidos())
      const persona = { poseeTodasLasHabilidades: jest.fn(() => false) }

      expect(perfil.cumpleRequisitos(persona)).toBe(false)
    })
  })

})

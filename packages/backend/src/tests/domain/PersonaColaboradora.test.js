import { PersonaColaboradora } from "../../domain/PersonaColaboradora.js"
import { DatosIdentificacionRequeridosError } from "../../domain/errors/DatosIdentificacionRequeridosError.js"
import { describe, it, expect } from "@jest/globals"

const cuentaFake = { nombreUsuario: "ana123", tipo: "GITHUB" }
const habilidadFake = (codigo) => ({ 
  codigo: codigo, 
  id: codigo, 
  titulo: `Habilidad ${codigo}` 
});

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
      expect(persona.colaboraciones).toEqual([])
      expect(persona.presentacion).toBeNull()
    })

    it("guarda los datos provistos", () => {
      const persona = new PersonaColaboradora({
        id: "p1",
        nombre: "Ana",
        apellido: "Pérez",
        pronombres: ["ella"],
        presentacion: "Desarrolladora frontend",
        cuentas: [cuentaFake],
        habilidades: [habilidadFake("h1")],
      })

      expect(persona.id).toBe("p1")
      expect(persona.nombre).toBe("Ana")
      expect(persona.apellido).toBe("Pérez")
      expect(persona.pronombres).toEqual(["ella"])
      expect(persona.presentacion).toBe("Desarrolladora frontend")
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
        const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev",cuentas: [cuentaFake], });
        const cuentaNueva = { nombreUsuario: "ana_git", tipo: "GITHUB" };

        persona.agregarCuenta(cuentaNueva);

        expect(persona.cuentas).toHaveLength(2);
        expect(persona.cuentas).toContainEqual(cuentaNueva);
      });

      it("permite eliminar una cuenta existente", () => {
        const persona = new PersonaColaboradora({ 
          nombreFantasia: "AnaDev", 
          cuentas: [cuentaFake] 
        });

        persona.eliminarCuenta("ana123", "GITHUB");

        expect(persona.cuentas).toHaveLength(0);
      });
    });

  describe("_agregarColaboracion", () => {
    it("agrega la colaboración a la lista interna", () => {
      const persona = new PersonaColaboradora({ nombreFantasia: "AnaDev" })
      const colaboracionFake = { id: "c1" }

      persona._agregarColaboracion(colaboracionFake)

      expect(persona.colaboraciones).toHaveLength(1)
      expect(persona.colaboraciones[0]).toBe(colaboracionFake)
    })
  })
})

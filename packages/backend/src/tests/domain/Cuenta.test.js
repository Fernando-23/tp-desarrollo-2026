import { Cuenta } from "../../domain/Cuenta.js"
import { DomainError } from "../../domain/errors/DomainError.js"
import { CuentaMissingFieldError, CuentaParamInvalidoError } from "../../domain/errors/ColaboradorErrors.js"
import { TipoCuenta } from "../../domain/enums/TipoCuenta.js"
import { describe, it, expect } from "@jest/globals"

const tipoValido = Object.values(TipoCuenta)[0]

describe("Cuenta", () => {
  describe("validaciones de creación", () => {
    it("lanza DomainError si falta el nombreUsuario", () => {
      expect(() => new Cuenta({ nombreUsuario: undefined, tipo: tipoValido })).toThrow(DomainError)
      expect(() => new Cuenta({ nombreUsuario: undefined, tipo: tipoValido })).toThrow(CuentaMissingFieldError)
    })

    it("lanza DomainError si el tipo no pertenece a TipoCuenta", () => {
      expect(() => new Cuenta({ nombreUsuario: "ana123", tipo: "INEXISTENTE" })).toThrow(DomainError)
      expect(() => new Cuenta({ nombreUsuario: "ana123", tipo: "INEXISTENTE" })).toThrow(CuentaParamInvalidoError)
    })

    it("lanza DomainError si no se provee tipo", () => {
      expect(() => new Cuenta({ nombreUsuario: "ana123", tipo: undefined })).toThrow(DomainError)
    })
  })

  describe("creación válida", () => {
    it("crea la cuenta con nombreUsuario y tipo válidos", () => {
      const cuenta = new Cuenta({ nombreUsuario: "ana123", tipo: tipoValido })

      expect(cuenta.nombreUsuario).toBe("ana123")
      expect(cuenta.tipo).toBe(tipoValido)
    })

    it.each(Object.values(TipoCuenta))("acepta el tipo de cuenta %s", tipo => {
      expect(() => new Cuenta({ nombreUsuario: "ana123", tipo })).not.toThrow()
    })
  })
})

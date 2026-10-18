import { describe, test, expect } from "@jest/globals";
import { MedioDeContactoService } from "../../services/MedioDeContactoService.js";
import { ColaboradorService } from "../../services/ColaboradorService.js";
import { crearColaboradorRepository } from "../helpers/crearColaboradorRepository.js";
import { ConflictError } from "../../domain/errors/ConflictError.js";
import { NotFoundError } from "../../domain/errors/NotFoundError.js";

function crearServicios() {
    const repository = crearColaboradorRepository();
    const colaboradores = new ColaboradorService(repository, {});
    const medios = new MedioDeContactoService(repository, colaboradores);
    return { repository, colaboradores, medios };
}

describe("MedioDeContactoService con modelo de almacenamiento simulado", () => {
    test("crea, modifica y elimina un medio conservando ID, otros medios y aceptación", async () => {
        const { colaboradores, medios, repository } = crearServicios();
        const persona = await colaboradores.crearColaborador({ nombreFantasia: "Ana", aceptaMensajeriaInterna: true });
        const email = await medios.crear(persona.id, { tipo: "EMAIL", valor: " ana@example.com " });
        const sms = await medios.crear(persona.id, { tipo: "SMS", valor: "+5491123456789" });

        const actualizado = await medios.actualizar(persona.id, email.id, { valor: "nueva@example.com" });
        expect(actualizado.id).toBe(email.id);
        expect(actualizado.tipo).toBe("EMAIL");
        expect(actualizado.valor).toBe("nueva@example.com");
        expect(await medios.obtenerPorId(persona.id, sms.id)).toEqual(sms);

        await medios.actualizar(persona.id, sms.id, { tipo: "WHATSAPP" });
        expect((await medios.obtenerPorId(persona.id, sms.id)).valor).toBe("+5491123456789");
        await medios.eliminar(persona.id, email.id);
        expect((await medios.listar(persona.id)).map(medio => medio.id)).toEqual([sms.id]);
        expect((await repository.findById(persona.id)).aceptaMensajeriaInterna).toBe(true);
        await medios.eliminar(persona.id, sms.id);
        expect(await medios.listar(persona.id)).toEqual([]);
    });

    test("no permite consultar, modificar ni eliminar un medio de otra persona", async () => {
        const { colaboradores, medios } = crearServicios();
        const ana = await colaboradores.crearColaborador({ nombreFantasia: "Ana" });
        const otra = await colaboradores.crearColaborador({ nombreFantasia: "Otra" });
        const medio = await medios.crear(ana.id, { tipo: "EMAIL", valor: "ana@example.com" });

        await expect(medios.obtenerPorId(otra.id, medio.id)).rejects.toThrow(NotFoundError);
        await expect(medios.actualizar(otra.id, medio.id, { valor: "otra@example.com" })).rejects.toThrow(NotFoundError);
        await expect(medios.eliminar(otra.id, medio.id)).rejects.toThrow(NotFoundError);
        expect((await medios.obtenerPorId(ana.id, medio.id)).valor).toBe("ana@example.com");
        expect(await medios.listar(otra.id)).toEqual([]);
    });

    test("rechaza duplicados al crear y editar sin alterar los medios guardados", async () => {
        const { colaboradores, medios } = crearServicios();
        const persona = await colaboradores.crearColaborador({ nombreFantasia: "Ana" });
        const primero = await medios.crear(persona.id, { tipo: "EMAIL", valor: "ana@example.com" });
        const segundo = await medios.crear(persona.id, { tipo: "EMAIL", valor: "otra@example.com" });

        await expect(medios.crear(persona.id, { tipo: "EMAIL", valor: " ANA@example.com " })).rejects.toThrow(ConflictError);
        await expect(medios.actualizar(persona.id, segundo.id, { valor: "ANA@example.com" })).rejects.toThrow(ConflictError);
        expect(await medios.listar(persona.id)).toEqual([primero, segundo]);
        expect(segundo.valor).toBe("otra@example.com");
    });

    test("exige que la persona exista incluso para listar o crear medios", async () => {
        const { medios } = crearServicios();
        await expect(medios.listar("inexistente")).rejects.toThrow(NotFoundError);
        await expect(medios.crear("inexistente", { tipo: "EMAIL", valor: "ana@example.com" })).rejects.toThrow(NotFoundError);
    });
});

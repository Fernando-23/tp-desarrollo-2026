import { MedioDeContacto } from "../domain/MedioDeContacto.js";

export class MedioDeContactoService {
    constructor(colaboradorRepository, colaboradorService) {
        this.colaboradorRepository = colaboradorRepository;
        this.colaboradorService = colaboradorService;
    }

    async listar(colaboradorId) {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        return colaborador.mediosDeContacto;
    }

    async obtenerPorId(colaboradorId, medioId) {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        return colaborador.obtenerMedioDeContactoPorId(medioId);
    }

    async crear(colaboradorId, datos) {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        const medio = colaborador.agregarMedioDeContacto(new MedioDeContacto(datos));
        await this.colaboradorRepository.save(colaborador);
        return medio;
    }

    async actualizar(colaboradorId, medioId, datos) {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        const medio = colaborador.actualizarMedioDeContacto(medioId, datos);
        await this.colaboradorRepository.save(colaborador);
        return medio;
    }

    async eliminar(colaboradorId, medioId) {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        colaborador.eliminarMedioDeContacto(medioId);
        await this.colaboradorRepository.save(colaborador);
    }
}

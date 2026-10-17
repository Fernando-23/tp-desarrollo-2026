//import { Colaboracion } from '../domain/Colaboracion.js';

export class ColaboracionService {
    constructor(colaboracionRepository, colaboradorService, proyectoService) {
        this.colaboracionRepository = colaboracionRepository;
        this.colaboradorService = colaboradorService;
        this.proyectoService = proyectoService;
    }

    async anotarAProyecto(colaboradorId, proyectoId, { esAnonima = false } = {}) {
        // 1. Validar que la persona colaboradora exista: se encarga el service de colaborador
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        // 2. Validar que el proyecto exista
        const proyecto = await this.proyectoService.obtenerProyectoPorId(proyectoId);
         // 3. Validar que el proyecto no esté cerrado
        const nuevaColaboracion = proyecto.anotarColaborador(colaborador, { esAnonima });
        // 4. Persistimos
        const colaboracionGuardada = await this.colaboracionRepository.save(nuevaColaboracion);

        return colaboracionGuardada;
    }

    async obtenerTodasLasColaboraciones() {
        return await this.colaboracionRepository.findAll();
    }

    async obtenerColaboracionesPorColaborador(colaboradorId) {
        await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        return await this.colaboracionRepository.findByColaboradorId(colaboradorId);
    }
}
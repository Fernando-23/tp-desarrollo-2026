import { NotFoundError } from '../domain/errors/NotFoundError.js';
//import { Colaboracion } from '../domain/Colaboracion.js';

export class ColaboracionService {
    constructor(colaboradorRepository, colaboracionRepository, proyectoRepository) {
        this.colaboradorRepository = colaboradorRepository;
        this.colaboracionRepository = colaboracionRepository;
        this.proyectoRepository = proyectoRepository;
    }

    async anotarAProyecto(colaboradorId, proyectoId) {
        // 1. Validar que la persona colaboradora exista
        const colaborador = await this.colaboradorRepository.findById(colaboradorId);
        if (!colaborador) {
            throw new NotFoundError(`Persona colaboradora con id ${colaboradorId} no encontrada`);
        }

        // 2. Validar que el proyecto exista
        const proyecto = await this.proyectoRepository.findById(proyectoId);
        if (!proyecto) {
            throw new NotFoundError(`Proyecto con id ${proyectoId} no encontrado`);
        }

         // 3. Validar que el proyecto no esté cerrado
        const nuevaColaboracion = proyecto.anotarColaborador(colaborador);
       

        // 4. Persistimos
        const colaboracionGuardada = await this.colaboracionRepository.save(nuevaColaboracion);

        return colaboracionGuardada;
    }

    async obtenerTodasLasColaboraciones() {
        return await this.colaboracionRepository.findAll();
    }

    async obtenerColaboracionesPorColaborador(colaboradorId) {
        const colaborador = await this.colaboradorRepository.findById(colaboradorId);
        if (!colaborador) {
            throw new NotFoundError(`Persona colaboradora con id ${colaboradorId} no encontrada`);
        }
        return await this.colaboracionRepository.findByColaboradorId(colaboradorId);
    }
}
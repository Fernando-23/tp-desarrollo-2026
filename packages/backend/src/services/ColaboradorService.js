import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { PersonaColaboradora } from '../domain/PersonaColaboradora.js';
import { Colaboracion } from '../domain/Colaboracion.js';

export class ColaboradorService {
    constructor(colaboradorRepository, colaboracionRepository, proyectoRepository) {
        this.colaboradorRepository = colaboradorRepository;
        this.colaboracionRepository = colaboracionRepository;
        this.proyectoRepository = proyectoRepository;
    }

    async crearPersona(datos) {
        const nuevaPersona = new PersonaColaboradora(datos);
        return await this.colaboradorRepository.save(nuevaPersona);
    }

    async obtenerPersonaPorId(id) {
        const persona = await this.colaboradorRepository.findById(id);
        if (!persona) {
            throw new NotFoundError(`Persona colaboradora con id ${id} no encontrada`);
        }
        return persona;
    }

    async obtenerTodasLasPersonas() {
        return await this.colaboradorRepository.findAll();
    }


}
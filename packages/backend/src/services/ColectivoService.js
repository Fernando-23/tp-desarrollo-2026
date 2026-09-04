import { Colectivo } from '../domain/Colectivo.js';
import { NotFoundError } from '../errors/NotFoundError.js';

export class ColectivoService {

    constructor(colectivoRepository) {
        this.colectivoRepository = colectivoRepository;
    }

    async cargarColectivo(datosColectivo) {
        const colectivo = new Colectivo(datosColectivo);
        return await this.colectivoRepository.save(colectivo);
    }

    async obtenerColectivoPorId(id) {
        const colectivo = await this.colectivoRepository.findById(id);
        if (!colectivo) 
            throw new NotFoundError(`Colectivo con id ${id} no encontrado`);
        
        return colectivo;
    }
    
}
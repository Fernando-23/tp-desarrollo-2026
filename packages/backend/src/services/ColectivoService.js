import { Colectivo } from '../domain/Colectivo.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { DomainError } from '../domain/errors/DomainError.js';
import { Pais } from '../domain/Pais.js';
import { Provincia } from '../domain/Provincia.js';


export class ColectivoService {

    constructor(colectivoRepository,tipoColectivoRepository) {
        this.colectivoRepository = colectivoRepository;
        this.tipoColectivoRepository = tipoColectivoRepository;
    }

    async cargarColectivo(datosColectivo) {
        const {pais,provincia,tipo,...resto} = datosColectivo;

        const tipoInstancia = await this._chequearTipo(tipo);


        const colectivo = new Colectivo({
            ...resto,

            pais: pais ? new Pais({ nombre: pais }) : null,
            provincia: provincia ? new Provincia({ nombre: provincia }) : null,
            tipo: tipoInstancia,
        })

        return await this.colectivoRepository.save(colectivo);
    }

    async obtenerColectivoPorId(id) {
        const colectivo = await this.colectivoRepository.findById(id);
        if (!colectivo) 
            throw new NotFoundError(`Colectivo con id ${id} no encontrado`);
        
        return colectivo;
    }

    async _chequearTipo(nombreTipo) {
        if (!nombreTipo) 
            throw new DomainError("El colectivo debe tener un tipo");
    
        const tipo = await this.tipoColectivoRepository.findByNombre(nombreTipo);
        if (!tipo) 
            throw new NotFoundError(`No se encontró el tipo de colectivo "${nombreTipo}"`);
        return tipo;
    }

}
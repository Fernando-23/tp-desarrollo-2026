import { Colectivo } from '../domain/Colectivo.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { DomainError } from '../domain/errors/DomainError.js';


export class ColectivoService {

    constructor(colectivoRepository,tipoColectivoRepository,paisRepository,provinciaRepository) {
        this.colectivoRepository = colectivoRepository;
        this.tipoColectivoRepository = tipoColectivoRepository;
        this.paisRepository = paisRepository
        this.provinciaRepository = provinciaRepository
    }

    async cargarColectivo(datosColectivo) {
        const {pais,provincia,tipo,...resto} = datosColectivo;
        
        const tipoInstancia = await this._chequearTipo(tipo);
        const paisInstancia = await this._chequearPais(pais)
        const provinciaInstancia = await this._chequearProvincia(provincia)

        const colectivo = new Colectivo({
            ...resto,
            pais: pais ? paisInstancia : null,
            provincia: provincia ? provinciaInstancia : null,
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
        
        const nombreNormalizado = this._normalizar(nombreTipo)
        const tipo = await this.tipoColectivoRepository.findByNombre(nombreNormalizado);
        if (!tipo) 
            throw new NotFoundError(`No se encontró el tipo de colectivo "${nombreTipo}"`);
        return tipo;
    }

    async _chequearPais(nombrePais){
        if (!nombrePais) 
            return null;
        
        const nombreNormalizado = this._normalizar(nombrePais)
    
        const pais = await this.paisRepository.findByNombre(nombreNormalizado);
        if (!pais) 
            throw new NotFoundError(`No se encontró el pais "${nombrePais}"`);

        return pais;
    }


    async _chequearProvincia(nombreProvincia){
        if (!nombreProvincia) 
            return null;

        const nombreNormalizado = this._normalizar(nombreProvincia)

        const provincia = await this.provinciaRepository.findByNombre(nombreNormalizado);
        if (!provincia) 
            throw new NotFoundError(`No se encontró la provincia "${nombreNormalizado}"`);

        return provincia;
    }

    _normalizar(string){
        return string
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '_');
    }

}
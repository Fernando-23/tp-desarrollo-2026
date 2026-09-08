import { Colectivo } from '../domain/Colectivo.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { DomainError } from '../domain/errors/DomainError.js';
import { Pais } from '../domain/Pais.js';
import { Provincia } from '../domain/Provincia.js';

const NOMBRES_PROVINCIAS = [
    "Buenos Aires", "CABA", "Catamarca", "Chaco", "Chubut", "Córdoba",
    "Corrientes", "Entre Ríos", "Formosa", "Jujuy", "La Pampa", "La Rioja",
    "Mendoza", "Misiones", "Neuquén", "Río Negro", "Salta", "San Juan",
    "San Luis", "Santa Cruz", "Santa Fe", "Santiago del Estero",
    "Tierra del Fuego", "Tucumán",];


export class ColectivoService {

    constructor(colectivoRepository,tipoColectivoRepository) {
        this.colectivoRepository = colectivoRepository;
        this.tipoColectivoRepository = tipoColectivoRepository;
    }

    async cargarColectivo(datosColectivo) {
        const {pais,provincia,tipo,...resto} = datosColectivo;

        const paisInstancia = this._chequearPais(pais);
        const provinciaInstancia = this._chequearProvincia(provincia);
        const tipoInstancia = await this._chequearTipo(tipo);

        const colectivo = new Colectivo({
            ...resto,
            pais: paisInstancia,
            provincia: provinciaInstancia,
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

    _chequearPais(nombrePais) {  
        if (!nombrePais) return null;
        
        if (nombrePais !== "Argentina") // se supone que es solo para arg segun el tp
            throw new NotFoundError(`No se encontró el país "${nombrePais}"`);
        
        return new Pais({ nombre: nombrePais });
    }

    _chequearProvincia(nombreProvincia) {
        if (!nombreProvincia) return null;

        if (!NOMBRES_PROVINCIAS.includes(nombreProvincia))
            throw new NotFoundError(`No se encontró la provincia "${nombreProvincia}"`);

        return new Provincia({ nombre: nombreProvincia });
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
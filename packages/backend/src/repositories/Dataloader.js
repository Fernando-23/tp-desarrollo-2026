import { Pais } from "../domain/Pais.js";
import { Provincia } from "../domain/Provincia.js";
import { TipoColectivo } from "../domain/TipoColectivo.js";

export class Dataloader{
    static PAISES_INICIALES = ["argentina"]
    
    static PROVINCIAS_INICIALES = ["buenos_aires", "caba", "catamarca", "chaco", "chubut", "cordoba",
    "corrientes", "entre_rios", "formosa", "jujuy", "la_pampa", "la_rioja",
    "mendoza", "misiones", "neuquen", "rio_negro", "salta", "san_juan",
    "san_luis", "santa_cruz", "santa_fe", "santiago_del_estero",
    "tierra_del_fuego", "tucuman",];

    static TIPOS_INICIALES = ["fundacion","asociacion_barrial","ong","asamblea"];


    static cargarProvincias() {
        return this.PROVINCIAS_INICIALES.map(nombre => new Provincia({ nombre }));
    }

    static cargarPaises() {
        return this.PAISES_INICIALES.map(nombre => new Pais({ nombre }));
    }

    static cargarTiposIniciales(){
        return this.TIPOS_INICIALES.map(nombre => new TipoColectivo({ nombre }))
    }


}
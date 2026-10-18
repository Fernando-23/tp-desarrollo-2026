import { TipoColectivoModel } from "../models/TipoColectivoModel.js";
import { PaisModel } from "../models/PaisModel.js";
import { ProvinciaModel } from "../models/ProvinciaModel.js";
import { HabilidadModel } from "../models/HabilidadModel.js";
import { Dataloader } from "../repositories/Dataloader.js";
import { TipoColectivoRepository } from "../repositories/TipoColectivoRepository.js";
import { PaisRepository } from "../repositories/PaisRepository.js";
import { ProvinciaRepository } from "../repositories/ProvinciaRepository.js";
import { HabilidadRepository } from "../repositories/HabilidadRepository.js";
import { HabilidadService } from "../services/HabilidadService.js";

async function cargarSiVacia(modelo, cargarDatos, guardar) {
    if (await modelo.exists({})) return;

    const datos = cargarDatos();
    for (const dato of datos) await guardar(dato);

    console.log(`Seed básica: ${datos.length} registros cargados en ${modelo.collection.name}.`);
}

export async function cargarSeedBasica() {
    const tipoRepository = new TipoColectivoRepository();
    const paisRepository = new PaisRepository();
    const provinciaRepository = new ProvinciaRepository();
    const habilidadService = new HabilidadService(new HabilidadRepository());

    await cargarSiVacia(
        TipoColectivoModel,
        () => Dataloader.cargarTiposIniciales(),
        tipo => tipoRepository.save(tipo),
    );
    await cargarSiVacia(
        PaisModel,
        () => Dataloader.cargarPaises(),
        pais => paisRepository.save(pais),
    );
    await cargarSiVacia(
        ProvinciaModel,
        () => Dataloader.cargarProvincias(),
        provincia => provinciaRepository.save(provincia),
    );
    await cargarSiVacia(
        HabilidadModel,
        () => [
            { titulo: "JavaScript", descripcion: "Desarrollo con JavaScript moderno" },
            { titulo: "React", descripcion: "Desarrollo de interfaces con React" },
            { titulo: "Python", descripcion: "Desarrollo backend y scripting con Python" },
            { titulo: "Diseño UX", descripcion: "Diseño de experiencia de usuario" },
        ],
        datos => habilidadService.crearHabilidad(datos),
    );
}

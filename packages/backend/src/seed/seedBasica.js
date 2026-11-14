import { Dataloader } from "../repositories/Dataloader.js";
import { TipoColectivoRepository } from "../repositories/TipoColectivoRepository.js";
import { PaisRepository } from "../repositories/PaisRepository.js";
import { ProvinciaRepository } from "../repositories/ProvinciaRepository.js";
import { HabilidadRepository } from "../repositories/HabilidadRepository.js";
import { Habilidad } from "../domain/Habilidad.js";
import { HABILIDADES_INICIALES } from "./catalogoHabilidades.js";

async function completarCatalogo(nombre, datos, repositorio) {
    let agregados = 0;
    for (const dato of datos) {
        if (await repositorio.asegurar(dato)) agregados++;
    }
    console.log(`Seed básica: ${nombre}, ${agregados} agregados; ${datos.length} entradas requeridas aseguradas.`);
}

export async function cargarSeedBasica() {
    await completarCatalogo("tipos_colectivo", Dataloader.cargarTiposIniciales(), new TipoColectivoRepository());
    await completarCatalogo("paises", Dataloader.cargarPaises(), new PaisRepository());
    await completarCatalogo("provincias", Dataloader.cargarProvincias(), new ProvinciaRepository());
    await completarCatalogo(
        "habilidades",
        HABILIDADES_INICIALES.map(datos => new Habilidad({
            ...datos,
            codigo: Habilidad.normalizarCodigo(datos.titulo),
        })),
        new HabilidadRepository(),
    );
}

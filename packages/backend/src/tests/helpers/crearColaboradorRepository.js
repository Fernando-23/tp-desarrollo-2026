import { serialize, deserialize } from "node:v8";
import { ColaboradorRepository } from "../../repositories/ColaboradorRepository.js";

// Modelo aislado para las pruebas de servicios; devuelve documentos independientes como Mongo.
export function crearColaboradorRepository(habilidadRepository = {}) {
    const documentos = new Map();
    const copiar = dato => deserialize(serialize(dato));
    const model = {
        async updateOne({ _id }, { $set }) {
            documentos.set(_id, copiar({ _id, ...$set }));
        },
        findById(id) {
            return { lean: async () => copiar(documentos.get(id) ?? null) };
        },
    };
    return new ColaboradorRepository(habilidadRepository, model);
}

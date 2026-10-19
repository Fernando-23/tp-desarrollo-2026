import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cargarSeedBasica } from '../../seed/seedBasica.js';
import { TipoColectivoModel } from '../../models/TipoColectivoModel.js';
import { PaisModel } from '../../models/PaisModel.js';
import { ProvinciaModel } from '../../models/ProvinciaModel.js';
import { HabilidadModel } from '../../models/HabilidadModel.js';

const modelos = [TipoColectivoModel, PaisModel, ProvinciaModel, HabilidadModel];

describe('Seed básica al iniciar el backend', () => {
    let documentos;

    beforeEach(() => {
        documentos = new Map(modelos.map(modelo => [modelo, []]));
        jest.spyOn(console, 'log').mockImplementation(() => {});

        for (const modelo of modelos) {
            jest.spyOn(modelo, 'exists').mockImplementation(async () =>
                documentos.get(modelo)[0] ?? null,
            );
            jest.spyOn(modelo, 'updateOne').mockImplementation(async (filtro, { $set }) => {
                const documento = new modelo({ ...filtro, ...$set });
                await documento.validate();
                documentos.get(modelo).push(documento.toObject());
            });
        }
        jest.spyOn(HabilidadModel, 'findOne').mockImplementation(({ codigo }) => ({
            lean: async () => documentos.get(HabilidadModel).find(doc => doc.codigo === codigo) ?? null,
        }));
        jest.spyOn(HabilidadModel, 'create').mockImplementation(async datos => {
            const documento = new HabilidadModel(datos);
            await documento.validate();
            documentos.get(HabilidadModel).push(documento.toObject());
        });
    });

    afterEach(() => jest.restoreAllMocks());

    test('carga catálogos y habilidades cuando las colecciones están vacías o ausentes', async () => {
        await cargarSeedBasica();

        expect(documentos.get(TipoColectivoModel).map(doc => doc.nombre)).toEqual([
            'fundacion', 'asociacion_barrial', 'ong', 'asamblea',
        ]);
        expect(documentos.get(PaisModel).map(doc => doc.nombre)).toEqual(['argentina']);
        expect(documentos.get(ProvinciaModel)).toHaveLength(24);
        expect(documentos.get(ProvinciaModel).map(doc => doc.nombre)).toEqual(
            expect.arrayContaining(['buenos_aires', 'caba', 'tierra_del_fuego']),
        );
        expect(documentos.get(HabilidadModel).map(doc => doc.codigo)).toEqual([
            'javascript', 'react', 'python', 'diseno_ux',
        ]);
    });

    test('un segundo arranque conserva los mismos documentos e IDs sin escrituras', async () => {
        await cargarSeedBasica();
        const iniciales = JSON.stringify([...documentos.values()]);
        for (const modelo of modelos) modelo.updateOne.mockClear();
        HabilidadModel.create.mockClear();

        await cargarSeedBasica();

        expect(JSON.stringify([...documentos.values()])).toBe(iniciales);
        for (const modelo of modelos) expect(modelo.updateOne).not.toHaveBeenCalled();
        expect(HabilidadModel.create).not.toHaveBeenCalled();
    });

    test.each(modelos)('conserva una colección con datos y carga las otras vacías: $modelName', async modelo => {
        const existente = { _id: 'id-existente', nombre: 'dato-personalizado', descripcion: 'Conservar' };
        documentos.set(modelo, [existente]);

        await cargarSeedBasica();

        expect(documentos.get(modelo)).toEqual([existente]);
        expect(modelo.updateOne).not.toHaveBeenCalled();
        if (modelo === HabilidadModel) expect(HabilidadModel.create).not.toHaveBeenCalled();
        for (const otro of modelos.filter(otro => otro !== modelo)) {
            expect(documentos.get(otro).length).toBeGreaterThan(0);
        }
    });

    test('propaga un error de persistencia para impedir que el arranque continúe sin catálogos', async () => {
        const error = new Error('Mongo no disponible');
        PaisModel.updateOne.mockRejectedValueOnce(error);

        await expect(cargarSeedBasica()).rejects.toThrow(error);

        expect(ProvinciaModel.updateOne).not.toHaveBeenCalled();
        expect(HabilidadModel.create).not.toHaveBeenCalled();
    });
});

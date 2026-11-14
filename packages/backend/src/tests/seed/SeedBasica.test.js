import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cargarSeedBasica } from '../../seed/seedBasica.js';
import { HABILIDADES_INICIALES } from '../../seed/catalogoHabilidades.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { TipoColectivoModel } from '../../models/TipoColectivoModel.js';
import { PaisModel } from '../../models/PaisModel.js';
import { ProvinciaModel } from '../../models/ProvinciaModel.js';
import { HabilidadModel } from '../../models/HabilidadModel.js';

const modelos = [TipoColectivoModel, PaisModel, ProvinciaModel, HabilidadModel];
const cantidades = new Map([
    [TipoColectivoModel, 4], [PaisModel, 1], [ProvinciaModel, 24],
    [HabilidadModel, HABILIDADES_INICIALES.length],
]);

describe('Seed básica al iniciar el backend', () => {
    let documentos;

    beforeEach(() => {
        documentos = new Map(modelos.map(modelo => [modelo, []]));
        jest.spyOn(console, 'log').mockImplementation(() => {});

        for (const modelo of modelos) {
            jest.spyOn(modelo, 'init').mockResolvedValue(modelo);
            jest.spyOn(modelo, 'exists').mockImplementation(async filtro =>
                documentos.get(modelo).find(doc => Object.entries(filtro).every(([campo, valor]) => doc[campo] === valor)) ?? null,
            );
            jest.spyOn(modelo, 'updateOne').mockImplementation(async (filtro, { $setOnInsert }, opciones) => {
                expect(opciones).toEqual({ upsert: true, runValidators: true });
                const documento = new modelo($setOnInsert);
                await documento.validate();
                if (documentos.get(modelo).some(doc => Object.entries(filtro).every(([campo, valor]) => doc[campo] === valor))) {
                    return { upsertedCount: 0, modifiedCount: 0 };
                }
                documentos.get(modelo).push(documento.toObject());
                return { upsertedCount: 1, modifiedCount: 0 };
            });
        }
    });

    afterEach(() => jest.restoreAllMocks());

    test('asegura todos los catálogos cuando las colecciones están vacías o ausentes', async () => {
        await cargarSeedBasica();

        expect(documentos.get(TipoColectivoModel).map(doc => doc.nombre)).toEqual([
            'fundacion', 'asociacion_barrial', 'ong', 'asamblea',
        ]);
        expect(documentos.get(PaisModel).map(doc => doc.nombre)).toEqual(['argentina']);
        expect(documentos.get(ProvinciaModel)).toHaveLength(24);
        expect(documentos.get(ProvinciaModel).map(doc => doc.nombre)).toEqual(expect.arrayContaining([
            'buenos_aires', 'caba', 'catamarca', 'chaco', 'chubut', 'cordoba', 'corrientes',
            'entre_rios', 'formosa', 'jujuy', 'la_pampa', 'la_rioja', 'mendoza', 'misiones',
            'neuquen', 'rio_negro', 'salta', 'san_juan', 'san_luis', 'santa_cruz', 'santa_fe',
            'santiago_del_estero', 'tierra_del_fuego', 'tucuman',
        ]));
        const habilidades = documentos.get(HabilidadModel);
        expect(habilidades).toHaveLength(HABILIDADES_INICIALES.length);
        expect(habilidades.map(doc => doc.codigo)).toEqual(expect.arrayContaining([
            'javascript', 'react', 'python', 'diseno_ux', 'node.js', 'accesibilidad',
            'testing_e2e_con_cypress', 'uso_de_soap_ui', 'conocimientos_de_pandas',
            'estadistica_descriptiva', 'visualizacion_de_datos', 'rust', 'c', 'c++', 'c#',
        ]));
        expect(new Set(habilidades.map(doc => doc.codigo)).size).toBe(habilidades.length);
        expect(habilidades.every(doc => doc.descripcion.trim().length > 0)).toBe(true);
    });

    test('un segundo arranque conserva exactamente los mismos documentos e IDs', async () => {
        await cargarSeedBasica();
        const iniciales = JSON.stringify([...documentos.values()]);

        await cargarSeedBasica();

        expect(JSON.stringify([...documentos.values()])).toBe(iniciales);
        expect(console.log).toHaveBeenCalledWith(expect.stringContaining('habilidades, 0 agregados;'));
    });

    test.each(modelos)('completa una colección parcial y conserva datos personalizados: $modelName', async modelo => {
        await cargarSeedBasica();
        const existente = documentos.get(modelo)[0];
        if (modelo === HabilidadModel) {
            existente.titulo = 'Título personalizado';
            existente.descripcion = 'Descripción personalizada que se debe conservar';
        }
        const extra = modelo === HabilidadModel
            ? { _id: 'id-extra', titulo: 'Extra', codigo: 'extra', descripcion: 'Personalizada' }
            : { _id: 'id-extra', nombre: 'extra' };
        documentos.set(modelo, [existente, extra]);
        const original = JSON.stringify(existente);

        await cargarSeedBasica();

        expect(documentos.get(modelo)).toHaveLength(cantidades.get(modelo) + 1);
        expect(JSON.stringify(documentos.get(modelo)[0])).toBe(original);
        expect(documentos.get(modelo)).toContain(extra);
    });

    test('si falta una sola habilidad, agrega solamente esa y conserva todas las demás', async () => {
        await cargarSeedBasica();
        const faltante = documentos.get(HabilidadModel).pop();
        const existentes = JSON.stringify(documentos.get(HabilidadModel));

        await cargarSeedBasica();

        expect(JSON.stringify(documentos.get(HabilidadModel).slice(0, -1))).toBe(existentes);
        expect(documentos.get(HabilidadModel).at(-1)).toMatchObject({
            codigo: faltante.codigo, titulo: faltante.titulo, descripcion: faltante.descripcion,
        });
        expect(console.log).toHaveBeenCalledWith(expect.stringContaining('habilidades, 1 agregados;'));
    });

    test('dos ejecuciones simultáneas completan una sola copia de cada registro', async () => {
        await Promise.all([cargarSeedBasica(), cargarSeedBasica()]);

        for (const modelo of modelos) expect(documentos.get(modelo)).toHaveLength(cantidades.get(modelo));
    });

    test('mantiene los códigos de las habilidades actuales y distingue C, C++ y C#', () => {
        const codigos = HABILIDADES_INICIALES.map(({ titulo }) => Habilidad.normalizarCodigo(titulo));
        expect(codigos.filter(codigo => ['react', 'node.js', 'c', 'c++', 'c#'].includes(codigo))).toHaveLength(5);
        expect(codigos).not.toContain('desarrollo_web_react');
        expect(codigos).not.toContain('pandas');
    });

    test('propaga un error de persistencia para impedir el arranque con catálogos incompletos', async () => {
        const error = new Error('Mongo no disponible');
        PaisModel.updateOne.mockRejectedValueOnce(error);

        await expect(cargarSeedBasica()).rejects.toThrow(error);

        expect(ProvinciaModel.updateOne).not.toHaveBeenCalled();
        expect(HabilidadModel.updateOne).not.toHaveBeenCalled();
    });

    test('propaga errores al preparar los índices únicos', async () => {
        const error = new Error('Índice no disponible');
        TipoColectivoModel.init.mockRejectedValueOnce(error);

        await expect(cargarSeedBasica()).rejects.toThrow(error);

        expect(TipoColectivoModel.updateOne).not.toHaveBeenCalled();
    });
});

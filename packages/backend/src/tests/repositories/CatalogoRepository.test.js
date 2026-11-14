import { describe, expect, jest, test } from '@jest/globals';
import { asegurarRegistroCatalogo } from '../../repositories/asegurarRegistroCatalogo.js';

const crearModelo = error => ({
    init: jest.fn().mockResolvedValue(undefined),
    updateOne: jest.fn().mockRejectedValue(error),
    exists: jest.fn().mockResolvedValue({ _id: 'creado-por-otra-instancia' }),
});

describe('Inserción concurrente de entradas de catálogo', () => {
    test.each(['codigo', 'nombre'])('acepta un duplicado por %s solo si la entrada ya existe', async campo => {
        const error = { code: 11000, keyPattern: { [campo]: 1 } };
        const modelo = crearModelo(error);
        const filtro = { [campo]: 'entrada' };

        await expect(asegurarRegistroCatalogo(modelo, filtro, filtro)).resolves.toBe(false);
        expect(modelo.exists).toHaveBeenCalledWith(filtro);
    });

    test('propaga un duplicado si la entrada requerida no existe', async () => {
        const error = { code: 11000, keyPattern: { codigo: 1 } };
        const modelo = crearModelo(error);
        modelo.exists.mockResolvedValue(null);

        await expect(asegurarRegistroCatalogo(modelo, { codigo: 'rust' }, {})).rejects.toBe(error);
    });

    test('no oculta una colisión de ID con otra entrada', async () => {
        const error = { code: 11000, keyPattern: { _id: 1 } };
        const modelo = crearModelo(error);

        await expect(asegurarRegistroCatalogo(modelo, { codigo: 'rust' }, {})).rejects.toBe(error);
        expect(modelo.exists).not.toHaveBeenCalled();
    });

    test('no oculta errores de conexión aunque el registro exista', async () => {
        const error = new Error('Conexión interrumpida');
        const modelo = crearModelo(error);

        await expect(asegurarRegistroCatalogo(modelo, { nombre: 'argentina' }, {})).rejects.toBe(error);
        expect(modelo.exists).not.toHaveBeenCalled();
    });
});

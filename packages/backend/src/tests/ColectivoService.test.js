import { ColectivoService } from '../services/ColectivoService';
import {jest,test,expect} from '@jest/globals';


test('Se devuelve el colectivo cuando existe', async () => {
        // ------------- arrange
        const colectivoTest = {
            id: '1',
            nombre: 'Colectivo de prueba',
            descripcion: 'Descripción del colectivo de prueba',
            tipo: { nombre: 'FUNDACION' },
        };

        const mockColectivoRepo = {
            findById: jest.fn().mockResolvedValue(colectivoTest),
        };

        const colectivoService = new ColectivoService(mockColectivoRepo, {});

        // ------------- act
        const resultado = await colectivoService.obtenerColectivoPorId('1');

        // ------------- assert
        expect(mockColectivoRepo.findById).toHaveBeenCalledWith('1');
        expect(resultado).toEqual(colectivoTest);
    });
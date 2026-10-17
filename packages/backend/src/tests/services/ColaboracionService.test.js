import { ColaboracionService } from '../../services/ColaboracionService.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { ConflictError } from '../../domain/errors/ConflictError.js';
import { ProyectoCerradoError } from '../../domain/errors/ProyectoErrors.js';
import { HabilidadNoCumpleError } from '../../domain/errors/HabilidadNoCumpleError.js';
import { describe, jest, test, expect } from '@jest/globals';
import { ColaboracionDTO } from "../../dto/ColaboracionDTO.js"

describe('ColaboracionService', () => {

    describe('anotarAProyecto', () => {
        test('anota correctamente a un colaborador en un proyecto', async () => {
            // ------------- arrange
            const colaboradorFalso = { id: 1, nombreFantasia: 'test' };
            const colaboracionFalsa = { id: undefined, personaColaboradora: colaboradorFalso };
            const proyectoFalso = {
                id: 10,
                anotarColaborador: jest.fn().mockReturnValue(colaboracionFalsa),
            };

            const mockColaboradorService = { 
                obtenerColaboradorPorId: jest.fn().mockResolvedValue(colaboradorFalso) 
            };
            const mockProyectoService = { 
                obtenerProyectoPorId: jest.fn().mockResolvedValue(proyectoFalso) 
            };
            const mockColaboracionRepo = { 
                save: jest.fn(async (c) => c) 
            };

            const service = new ColaboracionService(mockColaboracionRepo, 
                mockColaboradorService, 
                mockProyectoService);

            // ------------- act
            const resultado = await service.anotarAProyecto(1, 10);

            // ------------- assert
            expect(mockColaboradorService.obtenerColaboradorPorId).toHaveBeenCalledWith(1);
            expect(mockProyectoService.obtenerProyectoPorId).toHaveBeenCalledWith(10);
            expect(proyectoFalso.anotarColaborador).toHaveBeenCalledWith(colaboradorFalso, { esAnonima: false });
            expect(mockColaboracionRepo.save).toHaveBeenCalledWith(colaboracionFalsa);
            expect(resultado).toEqual(colaboracionFalsa);
        });

        test('lanza NotFoundError si el colaborador no existe', async () => {
            // ------------- arrange
            const mockColaboradorService = { 
                obtenerColaboradorPorId: jest.fn().mockRejectedValue(new NotFoundError('No encontrado')) 
            };
            const mockProyectoService = { 
                obtenerProyectoPorId: jest.fn() 
            };
            const mockColaboracionRepo = { 
                save: jest.fn() 
            };

            const service = new ColaboracionService(
                mockColaboracionRepo, 
                mockColaboradorService, 
                mockProyectoService
            );

            // ------------- act & assert
            await expect(service.anotarAProyecto(999, 10)).rejects.toThrow(NotFoundError);
            expect(mockProyectoService.obtenerProyectoPorId).not.toHaveBeenCalled();
            expect(mockColaboracionRepo.save).not.toHaveBeenCalled();
        });

        test('lanza NotFoundError si el proyecto no existe', async () => {
            // ------------- arrange
            const colaboradorFalso = { id: 1 };
            
            const mockColaboradorService = { 
                obtenerColaboradorPorId: jest.fn().mockResolvedValue(colaboradorFalso) 
            };
            const mockProyectoService = { 
                obtenerProyectoPorId: jest.fn().mockRejectedValue(new NotFoundError('Proyecto no encontrado')) 
            };
            const mockColaboracionRepo = { 
                save: jest.fn() 
            };

            const service = new ColaboracionService(
                mockColaboracionRepo, 
                mockColaboradorService, 
                mockProyectoService
            );

            // ------------- act y assert
            await expect(service.anotarAProyecto(1, 999)).rejects.toThrow(NotFoundError);
            expect(mockColaboracionRepo.save).not.toHaveBeenCalled();
        });

        test('lanza error si el proyecto ya está cerrado', async () => {
            // ------------- arrange
            const colaboradorFalso = { id: 1 };
            const proyectoFalso = {
                id: 10,
                anotarColaborador: jest.fn(() => { throw new ProyectoCerradoError(10); }),
            };

            const mockColaboradorService = { 
                obtenerColaboradorPorId: jest.fn().mockResolvedValue(colaboradorFalso) 
            };
            const mockProyectoService = { 
                obtenerProyectoPorId: jest.fn().mockResolvedValue(proyectoFalso) 
            };
            const mockColaboracionRepo = { 
                save: jest.fn() 
            };

            const service = new ColaboracionService(
                mockColaboracionRepo, 
                mockColaboradorService, 
                mockProyectoService
            );

            // ------------- act y assert
            await expect(service.anotarAProyecto(1, 10)).rejects.toThrow(ConflictError);
            await expect(service.anotarAProyecto(1, 10)).rejects.toThrow(ProyectoCerradoError);
            expect(mockColaboracionRepo.save).not.toHaveBeenCalled();
        });


    test('lanza ConflictError (HabilidadNoCumpleError) si el colaborador no cumple las habilidades', async () => {
            // ------------- arrange
            const colaboradorFalso = { id: 1 };
            const proyectoFalso = {
                id: 10,
                anotarColaborador: jest.fn(() => { throw new HabilidadNoCumpleError(); }),
            };

            const mockColaboradorService = { 
                obtenerColaboradorPorId: jest.fn().mockResolvedValue(colaboradorFalso) 
            };
            const mockProyectoService = { 
                obtenerProyectoPorId: jest.fn().mockResolvedValue(proyectoFalso) 
            };
            const mockColaboracionRepo = { 
                save: jest.fn() 
            };

            const service = new ColaboracionService(
                mockColaboracionRepo, 
                mockColaboradorService, 
                mockProyectoService
            );

            // ------------- act y assert
            await expect(service.anotarAProyecto(1, 10)).rejects.toThrow(ConflictError);
            await expect(service.anotarAProyecto(1, 10)).rejects.toThrow(HabilidadNoCumpleError);
            expect(mockColaboracionRepo.save).not.toHaveBeenCalled();
        });

        test('anota de forma anónima cuando se indica', async () => {
            const colaboradorFalso = { id: 1 };
            const colaboracionFalsa = { esAnonima: true };
            const proyectoFalso = { id: 10, anotarColaborador: jest.fn().mockReturnValue(colaboracionFalsa) };
            const service = new ColaboracionService(
                { save: jest.fn(async c => c) },
                { obtenerColaboradorPorId: jest.fn().mockResolvedValue(colaboradorFalso) },
                { obtenerProyectoPorId: jest.fn().mockResolvedValue(proyectoFalso) }
            );

            await service.anotarAProyecto(1, 10, { esAnonima: true });

            expect(proyectoFalso.anotarColaborador).toHaveBeenCalledWith(colaboradorFalso, { esAnonima: true });
        });
    });

    describe('obtenerTodasLasColaboraciones', () => {
        test('devuelve la lista completa', async () => {
            // ------------- arrange
            const colaboracionesFalsas = [{ id: 1 }, { id: 2 }];
            const mockColaboracionRepo = { 
                findAll: jest.fn().mockResolvedValue(colaboracionesFalsas) 
            };

            const service = new ColaboracionService(mockColaboracionRepo, {}, {});

            // ------------- act
            const resultado = await service.obtenerTodasLasColaboraciones();

            // ------------- assert
            expect(resultado).toEqual(colaboracionesFalsas);
        });
    });

    describe('obtenerColaboracionesPorColaborador', () => {
        test('devuelve las colaboraciones del colaborador cuando existe', async () => {
            // ------------- arrange
            const colaboradorFalso = { id: 1 };
            const colaboracionesFalsas = [{ id: 1, personaColaboradora: colaboradorFalso }];

            const mockColaboradorService = { 
                obtenerColaboradorPorId: jest.fn().mockResolvedValue(colaboradorFalso) 
            };
            const mockColaboracionRepo = { 
                findByColaboradorId: jest.fn().mockResolvedValue(colaboracionesFalsas) 
            };

            const service = new ColaboracionService(
                mockColaboracionRepo, 
                mockColaboradorService, 
                {}
            );

            // ------------- act
            const resultado = await service.obtenerColaboracionesPorColaborador(1);

            // ------------- assert
            expect(mockColaboradorService.obtenerColaboradorPorId).toHaveBeenCalledWith(1);
            expect(mockColaboracionRepo.findByColaboradorId).toHaveBeenCalledWith(1);
            expect(resultado).toEqual(colaboracionesFalsas);
        });

        test('lanza NotFoundError si el colaborador no existe', async () => {
            // ------------- arrange
            const mockColaboradorService = { 
                obtenerColaboradorPorId: jest.fn().mockRejectedValue(new NotFoundError('No encontrado')) 
            };
            const mockColaboracionRepo = { 
                findByColaboradorId: jest.fn() 
            };

            const service = new ColaboracionService(
                mockColaboracionRepo, 
                mockColaboradorService, 
                {}
            );

            // ------------- act y assert
            await expect(service.obtenerColaboracionesPorColaborador(999)).rejects.toThrow(NotFoundError);
            expect(mockColaboracionRepo.findByColaboradorId).not.toHaveBeenCalled();
        });
    });


    describe("ColaboracionDTO", () => {
        const base = { id: "c1", fechaInscripcion: new Date(), proyecto: { id: "pr1" } }

        it("expone personaId si la colaboración es pública", () => {
            const dto = new ColaboracionDTO({ ...base, esAnonima: false, personaColaboradora: { id: "p1" } })
            expect(dto.personaId).toBe("p1")
        })

        it("oculta personaId si la colaboración es anónima", () => {
            const dto = new ColaboracionDTO({ ...base, esAnonima: true, personaColaboradora: { id: "p1" } })
            expect(dto.personaId).toBeNull()
            expect(dto.esAnonima).toBe(true)
        })
    })

});
import "dotenv/config";
import mongoose from "mongoose";
import { conectarDB } from "../config/db.js";

import { ColectivoModel } from "../models/ColectivoModel.js";
import { HabilidadModel } from "../models/HabilidadModel.js";
import { ProyectoModel } from "../models/ProyectoModel.js";
import { PaisModel } from "../models/PaisModel.js";
import { ProvinciaModel } from "../models/ProvinciaModel.js";
import { TipoColectivoModel } from "../models/TipoColectivoModel.js";
import { Dataloader } from "../repositories/Dataloader.js";
import { ColectivoRepository } from "../repositories/ColectivoRepository.js";
import { HabilidadRepository } from "../repositories/HabilidadRepository.js";
import { ProyectoRepository } from "../repositories/ProyectoRepository.js";
import { TipoColectivoRepository } from "../repositories/TipoColectivoRepository.js";
import { PaisRepository } from "../repositories/PaisRepository.js";
import { ProvinciaRepository } from "../repositories/ProvinciaRepository.js";

import { ColectivoService } from "../services/ColectivoService.js";
import { HabilidadService } from "../services/HabilidadService.js";
import { ProyectoService } from "../services/ProyectoService.js";

import { ColaboradorModel } from "../models/ColaboradorModel.js";
import { PostulacionModel } from "../models/PostulacionModel.js";

import { ColaboradorRepository } from "../repositories/ColaboradorRepository.js";
import { PostulacionRepository } from "../repositories/PostulacionRepository.js";

import { ColaboradorService } from "../services/ColaboradorService.js";
import { PostulacionService } from "../services/PostulacionService.js";

const diasDesdeHoy = (dias) => new Date(Date.now() + dias * 24 * 60 * 60 * 1000);

async function limpiar() {
    await Promise.all([
        ProyectoModel.deleteMany({}),
        ColectivoModel.deleteMany({}),
        HabilidadModel.deleteMany({}),
        ColaboradorModel.deleteMany({}),
        PostulacionModel.deleteMany({}),
        TipoColectivoModel.deleteMany({}),
        PaisModel.deleteMany({}),
        ProvinciaModel.deleteMany({}),
    ]);
}

async function seed() {
    await conectarDB();
    await limpiar();

    const colectivoRepository = new ColectivoRepository();
    const habilidadRepository = new HabilidadRepository();
    const colaboradorRepository = new ColaboradorRepository(habilidadRepository);
    const proyectoRepository = new ProyectoRepository(colectivoRepository, habilidadRepository);
    const postulacionRepository = new PostulacionRepository(colaboradorRepository, proyectoRepository);
    const tipoColectivoRepository = new TipoColectivoRepository();
    const paisRepository = new PaisRepository();
    const provinciaRepository = new ProvinciaRepository();

    for (const tipo of Dataloader.cargarTiposIniciales()) await tipoColectivoRepository.save(tipo);
    for (const pais of Dataloader.cargarPaises()) await paisRepository.save(pais);
    for (const provincia of Dataloader.cargarProvincias()) await provinciaRepository.save(provincia);
    const colectivoService = new ColectivoService(
        colectivoRepository,
        tipoColectivoRepository,
        paisRepository,
        provinciaRepository
    );
    const habilidadService = new HabilidadService(habilidadRepository);
    const colaboradorService = new ColaboradorService(colaboradorRepository, habilidadService);
    const proyectoService = new ProyectoService(proyectoRepository, colectivoService, habilidadService, colaboradorService, postulacionRepository);
    const postulacionService = new PostulacionService(postulacionRepository, proyectoRepository, colectivoService, colaboradorService);

    const habilidades = [
        { titulo: "JavaScript", descripcion: "Desarrollo con JavaScript moderno" },
        { titulo: "React", descripcion: "Desarrollo de interfaces con React" },
        { titulo: "Python", descripcion: "Desarrollo backend y scripting con Python" },
        { titulo: "Diseño UX", descripcion: "Diseño de experiencia de usuario" },
    ];
    for (const datos of habilidades) {
        await habilidadService.crearHabilidad(datos);
    }

    // ---------- colectivos ----------
    const fundacion = await colectivoService.cargarColectivo({
        nombre: "Fundación Manos Unidas",
        descripcion: "Fundación dedicada a la inclusión digital en barrios populares",
        tipo: "Fundación",
        pais: "Argentina",
        provincia: "Buenos Aires",
        ciudad: "La Plata",
    });

    const comedor = await colectivoService.cargarColectivo({
        nombre: "Comedor Los Pibes",
        descripcion: "Comedor comunitario que necesita organizar sus donaciones",
        tipo: "Fundación",
        pais: "Argentina",
        provincia: "Buenos Aires",
    });


    const perfilBase = {
        unidadCompromiso: "HORAS_MENSUALES",
        cantidadHoras: 10,
        modalidadesColaboracion: ["GRATUITA"],
    };

    // ---------- proyectos ----------
    const turnos = await proyectoService.crearProyecto({
        titulo: "Plataforma de turnos",
        descripcion: "Sistema web para que los vecinos saquen turno en los talleres",
        colectivoId: fundacion.id,
        busquedaAbierta: true,
        fechaLimite: diasDesdeHoy(60),
        enlaceSistemaEnFuncionamiento: "https://turnos.manosunidas.org",
        enlaceCodigoFuente: "https://github.com/manosunidas/turnos",
        perfiles: [{
            ...perfilBase,
            nombre: "Frontend",
            descripcion: "Desarrollo de la interfaz de reserva de turnos",
            habilidadesRequeridas: ["javascript", "react"],
            habilidadesOpcionales: ["diseno_ux"],
        }],
    });

    const inventario = await proyectoService.crearProyecto({
        titulo: "Sistema de inventario de donaciones",
        descripcion: "Registro de alimentos donados y control de vencimientos",
        colectivoId: comedor.id,
        busquedaAbierta: true,
        fechaLimite: diasDesdeHoy(90),
        enlaceSistemaEnFuncionamiento: "https://inventario.lospibes.org",
        enlaceCodigoFuente: "https://github.com/lospibes/inventario",
        perfiles: [{
            ...perfilBase,
            nombre: "Backend",
            descripcion: "API para registrar y consultar donaciones",
            habilidadesRequeridas: ["python"],
        }],
    });

    const sitio = await proyectoService.crearProyecto({
        titulo: "Sitio institucional",
        descripcion: "Página web con la información y las actividades de la fundación",
        colectivoId: fundacion.id,
        busquedaAbierta: true,
        fechaLimite: diasDesdeHoy(30),
        enlaceSistemaEnFuncionamiento: "https://manosunidas.org",
        enlaceCodigoFuente: "https://github.com/manosunidas/sitio",
        perfiles: [{
            ...perfilBase,
            nombre: "Diseño",
            descripcion: "Diseño de la identidad visual del sitio",
            habilidadesRequeridas: ["diseno_ux"],
        }],
    });
    

    // Dos perfiles para elegir a cuál postularse.
    const integral = await proyectoService.crearProyecto({
        titulo: "Plataforma integral",
        descripcion: "Aplicación completa con frontend y backend para gestionar voluntarios",
        colectivoId: comedor.id,
        busquedaAbierta: true, 
        fechaLimite: diasDesdeHoy(45),
        enlaceSistemaEnFuncionamiento: "https://integral.lospibes.org",
        enlaceCodigoFuente: "https://github.com/lospibes/integral",
        perfiles: [
            { ...perfilBase, nombre: "Frontend", descripcion: "Interfaz de la plataforma",
            habilidadesRequeridas: ["javascript", "react"] },
            { ...perfilBase, nombre: "Backend", descripcion: "API de la plataforma",
            habilidadesRequeridas: ["python"] },
        ],
    });

    // Sin perfiles todavía: aún no hay un perfil al que postularse.
    const sinPerfiles = await proyectoService.crearProyecto({
        titulo: "Relevamiento inicial",
        descripcion: "Proyecto abierto a cualquier persona, todavía sin perfiles definidos",
        colectivoId: fundacion.id,
        busquedaAbierta: true,
        fechaLimite: diasDesdeHoy(20),
        enlaceSistemaEnFuncionamiento: "https://relevamiento.manosunidas.org",
        enlaceCodigoFuente: "https://github.com/manosunidas/relevamiento",
        perfiles: [],
    });

    // ---------- colaborador ----------
    const ana = await colaboradorService.crearColaborador({
        nombre: "Ana",
        apellido: "Pérez",
        pronombres: ["ella"],
        presentacion: "Desarrolladora frontend con experiencia en React",
        aceptaMensajeriaInterna: true,
        cuentas: [{ nombreUsuario: "ana-dev", tipo: "GITHUB" }],
        mediosDeContacto: [{ tipo: "EMAIL", valor: "ana@ejemplo.com" }],
        habilidades: ["javascript", "react", "diseno_ux"],
    });

    const pythonista = await colaboradorService.crearColaborador({
        nombreFantasia: "Pythonista",
        aceptaMensajeriaInterna: true,
        habilidades: ["python"],
    });

    // Solo una de las dos requeridas del perfil Frontend
    await colaboradorService.crearColaborador({
        nombreFantasia: "Novato JS",
        aceptaMensajeriaInterna: true,
        habilidades: ["javascript"],
    });

    // Perfil completo: dos cuentas, tres medios de contacto, todas las habilidades
    const fullstack = await colaboradorService.crearColaborador({
        nombreFantasia: "LuFull",
        nombre: "Lucía",
        apellido: "Fernández",
        pronombres: ["ella", "elle"],
        presentacion: "Fullstack con experiencia en proyectos comunitarios",
        aceptaMensajeriaInterna: true,
        cuentas: [
            { nombreUsuario: "lufull", tipo: "GITHUB" },
            { nombreUsuario: "lufull-gl", tipo: "GITLAB" },
        ],
        mediosDeContacto: [
            { tipo: "EMAIL", valor: "lucia@ejemplo.com" },
            { tipo: "WHATSAPP", valor: "+5491100000000" },
            { tipo: "SMS", valor: "+5491100000000" },
        ],
        habilidades: ["javascript", "react", "python", "diseno_ux"],
    });

    const disenadora = await colaboradorService.crearColaborador({
        nombreFantasia: "Pixel",
        aceptaMensajeriaInterna: true,
        habilidades: ["diseno_ux"],
    });

    // Sin habilidades cargadas todavía
    const sinHabilidades = await colaboradorService.crearColaborador({
        nombreFantasia: "Recién llegado",
        aceptaMensajeriaInterna: false,
        habilidades: [],
    });

    // Identificada solo por su cuenta
    const soloCuenta = await colaboradorService.crearColaborador({
        cuentas: [{ nombreUsuario: "usuario-gitlab", tipo: "GITLAB" }],
        habilidades: ["javascript"],
    });

    // ---------- postulaciones aceptadas ----------
    const postularYAceptar = async (persona, proyecto, perfilIndex = 0, opciones = {}) => {
        const postulacion = await postulacionService.postular(persona.id, proyecto.id, proyecto.perfiles[perfilIndex].id, opciones);
        await postulacionService.aceptar(proyecto.colectivo.id, postulacion.id);
    };

    // Ana: anónima
    await postularYAceptar(ana, turnos, 0, { esAnonima: true });

    // LuFull: dos públicas y una anónima
    await postularYAceptar(fullstack, turnos);
    await postularYAceptar(fullstack, inventario, 0, { esAnonima: true });
    await postularYAceptar(fullstack, integral);

    // Pythonista: pública en inventario, anónima en el perfil Backend de integral.
    await postularYAceptar(pythonista, inventario);
    await postularYAceptar(pythonista, integral, 1, { esAnonima: true });

    // Postularse no exige coincidencia de habilidades; sí un perfil existente.
    await postularYAceptar(sinHabilidades, integral, 1);
    await postularYAceptar(soloCuenta, turnos, 0, { esAnonima: true });

    // Participación aceptada en un proyecto que después se cierra.
    await postularYAceptar(disenadora, sitio);
    
    await proyectoService.cerrarProyecto(sitio.id);

    console.log(`Seed completo: ${habilidades.length} habilidades, 2 colectivos, 5 proyectos (1 cerrado), 7 colaboradores, 9 postulaciones aceptadas (4 anónimas).`);
    console.log(`Colaboradores -> Ana: ${ana.id} | Pythonista: ${pythonista.id} | LuFull: ${fullstack.id} | Pixel: ${disenadora.id} | Solo cuenta: ${soloCuenta.id}`);
    console.log(`Proyectos -> turnos: ${turnos.id} | inventario: ${inventario.id} | integral: ${integral.id} | sin perfiles: ${sinPerfiles.id} | sitio (cerrado): ${sitio.id}`);
}

export const ejecutarSeed = () => seed().finally(() => mongoose.disconnect());

// ejecutarSeed()
//     .catch((error) => {
//         console.error("Error en el seed:", error);
//         process.exitCode = 1;
//     });

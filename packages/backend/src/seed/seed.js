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
import { ColaboracionModel } from "../models/ColaboracionModel.js";

import { ColaboradorRepository } from "../repositories/ColaboradorRepository.js";
import { ColaboracionRepository } from "../repositories/ColaboracionRepository.js";

import { ColaboradorService } from "../services/ColaboradorService.js";
import { ColaboracionService } from "../services/ColaboracionService.js";

const diasDesdeHoy = (dias) => new Date(Date.now() + dias * 24 * 60 * 60 * 1000);

async function limpiar() {
    await Promise.all([
        ProyectoModel.deleteMany({}),
        ColectivoModel.deleteMany({}),
        HabilidadModel.deleteMany({}),
        ColaboradorModel.deleteMany({}),
        ColaboracionModel.deleteMany({}),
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
    const colaboracionRepository = new ColaboracionRepository(colaboradorRepository, proyectoRepository);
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
    const proyectoService = new ProyectoService(proyectoRepository, colectivoService, habilidadService, colaboradorService);
    const colaboracionService = new ColaboracionService(colaboracionRepository, colaboradorService, proyectoService);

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

    const turnos = await proyectoService.crearProyecto({
        titulo: "Plataforma de turnos",
        descripcion: "Sistema web para que los vecinos saquen turno en los talleres",
        colectivoId: fundacion.id,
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
    await proyectoService.cerrarProyecto(sitio.id);

    console.log(`Seed completo: ${habilidades.length} habilidades, 2 colectivos, 3 proyectos (1 cerrado).`);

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
        aceptaMensajeriaInterna: false,
        habilidades: ["python"],
    });

    // Solo tiene una de las dos requeridas del perfil Frontend: no debe aparecer como compatible
    await colaboradorService.crearColaborador({
        nombreFantasia: "Novato JS",
        aceptaMensajeriaInterna: true,
        habilidades: ["javascript"],
    });

    // ---------- colaboraciones ----------
    await colaboracionService.anotarAProyecto(ana.id, turnos.id, { esAnonima: true });
    await colaboracionService.anotarAProyecto(pythonista.id, inventario.id, { esAnonima: false });

    console.log(`Seed completo: ${habilidades.length} habilidades, 2 colectivos, 3 proyectos (1 cerrado), 3 colaboradores, 2 colaboraciones (1 anónima).`);
    console.log(`Ids para probar -> Ana: ${ana.id} | Pythonista: ${pythonista.id} | Proyecto turnos: ${turnos.id}`);
}

seed()
    .catch((error) => {
        console.error("Error en el seed:", error);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
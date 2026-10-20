
import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { crearRoutes } from "./routes/index.js";
import { generarSwagger } from "./config/swagger.js";

// Importa y ejecuta el registro de cada entidad en el registry compartido
import "./docs/ProyectoDocs.js";
import "./docs/ColaboradorDocs.js";
import "./docs/MedioDeContactoDocs.js";
import "./docs/NotificacionDocs.js";
import "./docs/PerfilDocs.js";
import "./docs/ColaboracionDocs.js";
import "./docs/ColectivoDocs.js";
import "./docs/HabilidadDocs.js";
import "./docs/HealthDocs.js";

// Repositories
import { ProyectoRepository } from "./repositories/ProyectoRepository.js";
import { ColaboradorRepository } from "./repositories/ColaboradorRepository.js";
import { ColaboracionRepository } from "./repositories/ColaboracionRepository.js";
import { ColectivoRepository } from "./repositories/ColectivoRepository.js";
import { TipoColectivoRepository } from "./repositories/TipoColectivoRepository.js";
import { HabilidadRepository } from "./repositories/HabilidadRepository.js";
import { NotificacionRepository } from "./repositories/NotificacionRepository.js";
import { PaisRepository } from "./repositories/PaisRepository.js";
import { ProvinciaRepository } from "./repositories/ProvinciaRepository.js";
import { PerfilRepository } from "./repositories/PerfilRepository.js";

// Services
import { ProyectoService } from "./services/ProyectoService.js";
import { ColaboradorService } from "./services/ColaboradorService.js";
import { MedioDeContactoService } from "./services/MedioDeContactoService.js";
import { NotificacionService } from "./services/NotificacionService.js";
import { ReplicacionNotificacionService } from "./services/ReplicacionNotificacionService.js";
import { GmailEmailNotificador } from "./integrations/notificaciones/GmailEmailNotificador.js";
import { TwilioSmsNotificador } from "./integrations/notificaciones/TwilioSmsNotificador.js";
import { TwilioWhatsAppNotificador } from "./integrations/notificaciones/TwilioWhatsAppNotificador.js";
import { TipoMedioContacto } from "./domain/enums/TipoMedioContacto.js";
import { cargarNotificacionesExternas } from "./config/notificacionesExternas.js";
import { ColaboracionService } from "./services/ColaboracionService.js";
import { ColectivoService } from "./services/ColectivoService.js";
import { HabilidadService } from "./services/HabilidadService.js";
import { PerfilService } from "./services/PerfilService.js";
import { LogroService } from "./services/LogroService.js";

// Middleware de errores
import { errorHandler } from "./middlewares/ErrorHandler.js";

const app = express();

app.use(express.json());
app.use(cors());

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(generarSwagger()));

// Instanciación de repositorios
const colectivoRepository = new ColectivoRepository();
const habilidadRepository = new HabilidadRepository();
const proyectoRepository = new ProyectoRepository(colectivoRepository, habilidadRepository);
const colaboradorRepository = new ColaboradorRepository(habilidadRepository);
const colaboracionRepository = new ColaboracionRepository(colaboradorRepository, proyectoRepository);
const tipoColectivoRepository = new TipoColectivoRepository();
const paisRepository = new PaisRepository();
const provinciaRepository = new ProvinciaRepository();
const perfilRepository = new PerfilRepository(proyectoRepository);
const notificacionRepository = new NotificacionRepository();

// Instanciación de servicios
const colectivoService = new ColectivoService(
    colectivoRepository,
    tipoColectivoRepository,
    paisRepository,
    provinciaRepository
);

const habilidadService = new HabilidadService(habilidadRepository);

const colaboradorService = new ColaboradorService(
    colaboradorRepository,
    habilidadService
);

const medioDeContactoService = new MedioDeContactoService(
    colaboradorRepository,
    colaboradorService
);

const proyectoService = new ProyectoService(
    proyectoRepository,
    colectivoService,
    habilidadService,
    colaboradorService,
    colaboracionRepository
);

const configuracionNotificaciones = cargarNotificacionesExternas();
const adaptadoresNotificacion = new Map();

if (configuracionNotificaciones.habilitadas && configuracionNotificaciones.email) {
    adaptadoresNotificacion.set(
        TipoMedioContacto.EMAIL,
        new GmailEmailNotificador(configuracionNotificaciones.email)
    );
}

if (configuracionNotificaciones.habilitadas && configuracionNotificaciones.sms) {
    adaptadoresNotificacion.set(
        TipoMedioContacto.SMS,
        new TwilioSmsNotificador(configuracionNotificaciones.sms)
    );
}

if (configuracionNotificaciones.habilitadas && configuracionNotificaciones.whatsapp) {
    adaptadoresNotificacion.set(
        TipoMedioContacto.WHATSAPP,
        new TwilioWhatsAppNotificador(configuracionNotificaciones.whatsapp)
    );
}

const replicacionNotificacionService = new ReplicacionNotificacionService(adaptadoresNotificacion);

const notificacionService = new NotificacionService(
    notificacionRepository,
    colectivoService,
    colaboradorService,
    proyectoService,
    replicacionNotificacionService
);

const colaboracionService = new ColaboracionService(
    colaboracionRepository,
    colaboradorService,
    proyectoService
);

const perfilService = new PerfilService(
    perfilRepository,
    proyectoService,
    habilidadService
);

// Servicio de gestión de logros
const logroService = new LogroService(proyectoRepository);

const services = {
    proyectoService,
    colaboradorService,
    medioDeContactoService,
    notificacionService,
    colaboracionService,
    colectivoService,
    habilidadService,
    perfilService,
    logroService
};

app.use("/api", crearRoutes(services));
app.use(errorHandler);

export default app;

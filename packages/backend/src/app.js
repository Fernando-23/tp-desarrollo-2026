
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import { crearRoutes } from "./routes/index.js";
import { crearAuthRoutes } from "./routes/AuthRoutes.js";
import { generarSwagger } from "./config/swagger.js";
import { cargarConfiguracionAuth, cargarOrigenesPermitidos } from "./config/auth.js";

// Importa y ejecuta el registro de cada entidad en el registry compartido
import "./docs/ProyectoDocs.js";
import "./docs/ColaboradorDocs.js";
import "./docs/MedioDeContactoDocs.js";
import "./docs/NotificacionDocs.js";
import "./docs/PostulacionDocs.js";
import "./docs/PerfilDocs.js";
import "./docs/ColectivoDocs.js";
import "./docs/HabilidadDocs.js";
import "./docs/HealthDocs.js";
import "./docs/AuthDocs.js";

// Repositories
import { ProyectoRepository } from "./repositories/ProyectoRepository.js";
import { ColaboradorRepository } from "./repositories/ColaboradorRepository.js";
import { ColectivoRepository } from "./repositories/ColectivoRepository.js";
import { TipoColectivoRepository } from "./repositories/TipoColectivoRepository.js";
import { HabilidadRepository } from "./repositories/HabilidadRepository.js";
import { NotificacionRepository } from "./repositories/NotificacionRepository.js";
import { PostulacionRepository } from "./repositories/PostulacionRepository.js";
import { UsuarioRepository } from "./repositories/UsuarioRepository.js";


// Services
import { ProyectoService } from "./services/ProyectoService.js";
import { HitoService } from "./services/HitoService.js";
import { ColaboradorService } from "./services/ColaboradorService.js";
import { MedioDeContactoService } from "./services/MedioDeContactoService.js";
import { NotificacionService } from "./services/NotificacionService.js";
import { ReplicacionNotificacionService } from "./services/ReplicacionNotificacionService.js";
import { GmailEmailNotificador } from "./integrations/notificaciones/GmailEmailNotificador.js";
import { BrevoEmailNotificador } from "./integrations/notificaciones/BrevoEmailNotificador.js";
import { TwilioSmsNotificador } from "./integrations/notificaciones/TwilioSmsNotificador.js";
import { TwilioWhatsAppNotificador } from "./integrations/notificaciones/TwilioWhatsAppNotificador.js";
import { TipoMedioContacto } from "./domain/enums/TipoMedioContacto.js";
import { cargarNotificacionesExternas } from "./config/notificacionesExternas.js";
import { ColectivoService } from "./services/ColectivoService.js";
import { HabilidadService } from "./services/HabilidadService.js";
import { PaisRepository } from "./repositories/PaisRepository.js";
import { ProvinciaRepository } from "./repositories/ProvinciaRepository.js";
import { PerfilRepository } from "./repositories/PerfilRepository.js";
import { PerfilService } from "./services/PerfilService.js";
import { PostulacionService } from "./services/PostulacionService.js";
import { AuthService } from "./services/AuthService.js";
import { RecuperacionContrasenaService } from "./services/RecuperacionContrasenaService.js";
import { RestablecimientoContrasenaRepository } from "./repositories/RestablecimientoContrasenaRepository.js";
import { cargarConfiguracionRecuperacion } from "./config/recuperacionContrasena.js";
import { WebhookService } from "./services/WebhookService.js";
import { EstadisticasService } from "./services/EstadisticasService.js";
import { LinkedInService } from "./services/LinkedInService.js";

import { errorHandler } from "./middlewares/ErrorHandler.js";
import { servirFrontend } from "./middlewares/Frontend.js";
import { crearAutenticacion } from "./middlewares/Autenticacion.js";

// Lanza un error si falta JWT_SECRET: el servidor no arranca sin secreto.
const configuracionAuth = cargarConfiguracionAuth();

const app = express();

app.use(express.json());
// Con cookies el origen debe ser explícito: "*" no se admite junto con credentials.
app.use(cors({ origin: cargarOrigenesPermitidos(), credentials: true }));
app.use(cookieParser());

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(generarSwagger(), {
    swaggerOptions: {
        operationsSorter: (a, b) => a.get("path").localeCompare(b.get("path"))
            || a.get("method").localeCompare(b.get("method")),
    },
}));


const colectivoRepository = new ColectivoRepository();
const habilidadRepository = new HabilidadRepository();
const proyectoRepository = new ProyectoRepository(colectivoRepository,habilidadRepository);
const colaboradorRepository = new ColaboradorRepository(habilidadRepository);
const postulacionRepository = new PostulacionRepository(colaboradorRepository, proyectoRepository);
const tipoColectivoRepository = new TipoColectivoRepository();
const paisRepository = new PaisRepository();
const provinciaRepository = new ProvinciaRepository();
const perfilRepository = new PerfilRepository(proyectoRepository);
const notificacionRepository = new NotificacionRepository();
const usuarioRepository = new UsuarioRepository();

const colectivoService = new ColectivoService(colectivoRepository, tipoColectivoRepository,paisRepository,provinciaRepository);

const habilidadService = new HabilidadService(habilidadRepository);

const colaboradorService = new ColaboradorService(
                                        colaboradorRepository, habilidadService );
const medioDeContactoService = new MedioDeContactoService(colaboradorRepository, colaboradorService);
const proyectoService = new ProyectoService(proyectoRepository,colectivoService,habilidadService,colaboradorService, postulacionRepository);
const configuracionNotificaciones = cargarNotificacionesExternas();
const adaptadoresNotificacion = new Map();

if (configuracionNotificaciones.habilitadas && configuracionNotificaciones.email) {
    const NotificadorEmail = configuracionNotificaciones.email.proveedor === "brevo" ? BrevoEmailNotificador : GmailEmailNotificador;
    adaptadoresNotificacion.set(TipoMedioContacto.EMAIL, new NotificadorEmail(configuracionNotificaciones.email));
}
if (configuracionNotificaciones.habilitadas && configuracionNotificaciones.sms) {
    adaptadoresNotificacion.set(TipoMedioContacto.SMS, new TwilioSmsNotificador(configuracionNotificaciones.sms));
}
if (configuracionNotificaciones.habilitadas && configuracionNotificaciones.whatsapp) {
    adaptadoresNotificacion.set(TipoMedioContacto.WHATSAPP, new TwilioWhatsAppNotificador(configuracionNotificaciones.whatsapp));
}

const replicacionNotificacionService = new ReplicacionNotificacionService(adaptadoresNotificacion);
const notificacionService = new NotificacionService(notificacionRepository, colectivoService, colaboradorService, proyectoService, replicacionNotificacionService);
const perfilService = new PerfilService(perfilRepository, proyectoService, habilidadService, notificacionRepository);

const webhookService = new WebhookService();
webhookService.worker.iniciar();
const estadisticasService = new EstadisticasService();
const linkedInService = new LinkedInService();
const hitoService = new HitoService(proyectoRepository, proyectoService);
const postulacionService = new PostulacionService(postulacionRepository, proyectoRepository, colectivoService, colaboradorService, webhookService);
proyectoService.webhookService = webhookService;


const authService = new AuthService(usuarioRepository, colectivoService, colaboradorService, configuracionAuth);
const autenticar = crearAutenticacion(authService, configuracionAuth.cookie.nombre);

const configuracionRecuperacion = cargarConfiguracionRecuperacion();
const enviadorEmailRecuperacion = configuracionRecuperacion.email
    ? new (configuracionRecuperacion.email.proveedor === "brevo" ? BrevoEmailNotificador : GmailEmailNotificador)(configuracionRecuperacion.email)
    : null;
const recuperacionService = new RecuperacionContrasenaService(usuarioRepository, new RestablecimientoContrasenaRepository(),
    authService, enviadorEmailRecuperacion, configuracionRecuperacion);

const services = { proyectoService, colaboradorService, medioDeContactoService, notificacionService, colectivoService, habilidadService, perfilService, postulacionService, webhookService, estadisticasService, linkedInService, hitoService };

app.use("/api/auth", crearAuthRoutes(authService, configuracionAuth, autenticar, recuperacionService));
app.use("/api", crearRoutes(services, autenticar));
app.use(servirFrontend());
app.use(errorHandler);

export default app;

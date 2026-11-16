import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { Usuario } from "../domain/Usuario.js";
import { EnlaceRecuperacionInvalidoError } from "../domain/errors/AuthErrors.js";
import { armarEmailRecuperacion } from "../integrations/notificaciones/plantillaEmailRecuperacion.js";

const MS_POR_MINUTO = 60_000;

const ESPERA_ENTRE_PEDIDOS_MS = MS_POR_MINUTO;

export const hashToken = token => createHash("sha256").update(token).digest("hex");

export class RecuperacionContrasenaService {
    // enviadorEmail: { enviarEmail({ destino, asunto, texto, html }) } o null si no hay proveedor.
    constructor(usuarioRepository, restablecimientoRepository, authService, enviadorEmail, configuracion, ahora = () => new Date()) {
        this.usuarioRepository = usuarioRepository;
        this.restablecimientoRepository = restablecimientoRepository;
        this.authService = authService;
        this.enviadorEmail = enviadorEmail;
        this.configuracion = configuracion;
        this.ahora = ahora;
    }

    async solicitar(email) {
        const usuario = await this.usuarioRepository.findByEmail(email);
        if (!usuario) return false;

        const ahora = this.ahora();
        const anterior = await this.restablecimientoRepository.buscarPorUsuario(usuario.id);
        if (anterior && ahora - anterior.creadoEn < ESPERA_ENTRE_PEDIDOS_MS) return false;

        const token = randomBytes(32).toString("base64url");
        const vigenciaMinutos = this.configuracion.vigenciaMinutos;
        await this.restablecimientoRepository.reemplazar({
            tokenHash: hashToken(token),
            usuarioId: usuario.id,
            creadoEn: ahora,
            venceEn: new Date(ahora.getTime() + vigenciaMinutos * MS_POR_MINUTO),
        });

        // despues del hashtag esa parte de la URL no llega al servidor ni a sus logs
        const enlace = `${this.configuracion.appUrl}/restablecer-contrasena#token=${token}`;
        if (!this.enviadorEmail) {
            this._sinProveedor(usuario.email, enlace);
            return true;
        }
        await this.enviadorEmail.enviarEmail({ destino: usuario.email, ...armarEmailRecuperacion(enlace, vigenciaMinutos) });
        return true;
    }

    // Valida el enlace, guarda la contraseña nueva e inicia sesión.
    async restablecer({ token, password }) {
        const pedido = await this.restablecimientoRepository.consumir(hashToken(token));
        // El índice TTL de Mongo puede tardar en borrar los vencidos: se compara la fecha igual.
        if (!pedido || pedido.venceEn <= this.ahora()) throw new EnlaceRecuperacionInvalidoError();

        const usuario = await this.usuarioRepository.findById(pedido.usuarioId);
        if (!usuario) throw new EnlaceRecuperacionInvalidoError();

        const passwordHash = await bcrypt.hash(password, this.configuracion.rondasHash);
        await this.usuarioRepository.actualizarPasswordHash(usuario.id, passwordHash);
        return this.authService.emitirSesion(new Usuario({ ...usuario, passwordHash }));
    }

    _sinProveedor(email, enlace) {
        // Sin proveedor de email, en desarrollo el enlace queda en la consola para poder probar.
        // En producción nunca se loguea: con el enlace cualquiera podría cambiar la contraseña.
        if (this.configuracion.mostrarEnlaceEnConsola) {
            console.info(`[recuperación de contraseña] Enlace para ${email}: ${enlace}`);
        } else {
            console.warn("Se pidió recuperar una contraseña pero no hay proveedor de email configurado.");
        }
    }
}

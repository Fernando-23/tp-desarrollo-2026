import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Usuario } from "../domain/Usuario.js";
import { RolUsuario } from "../domain/enums/RolUsuario.js";
import { TipoMedioContacto } from "../domain/enums/TipoMedioContacto.js";
import { ConflictError } from "../domain/errors/ConflictError.js";
import { CredencialesInvalidasError, NoAutenticadoError } from "../domain/errors/AuthErrors.js";

const ALGORITMO = "HS256";

export class AuthService {
    constructor(usuarioRepository, colectivoService, colaboradorService, configuracion) {
        this.usuarioRepository = usuarioRepository;
        this.colectivoService = colectivoService;
        this.colaboradorService = colaboradorService;
        this.configuracion = configuracion;
        this._hashFicticio = null;
    }

    // Crea el colectivo o la persona y su usuario en el mismo paso. El id del actor lo
    // genera el servidor, así nadie puede registrarse sobre un actor que ya existe.
    async registrar({ email, password, rol, colectivo, persona }) {
        if (await this.usuarioRepository.findByEmail(email)) {
            throw new ConflictError("Ya existe un usuario registrado con ese email.");
        }
        const passwordHash = await bcrypt.hash(password, this.configuracion.rondasHash);

        // Si los datos del actor son inválidos falla acá, antes de guardar el usuario.
        const actor = rol === RolUsuario.COLECTIVO
            ? await this.colectivoService.cargarColectivo(colectivo)
            : await this.colaboradorService.crearColaborador(this._conEmailDeCuenta(persona, email));

        let usuario;
        try {
            usuario = new Usuario({ email, passwordHash, rol, actorId: actor.id });
            await this.usuarioRepository.save(usuario);
        } catch (error) {
            // Sin transacción: se borra el actor para no dejarlo creado y sin dueño
            // (por ejemplo, si otro registro tomó el mismo email al mismo tiempo).
            await this._eliminarActor(rol, actor.id);
            throw error;
        }
        return { usuario, token: this._firmar(usuario) };
    }

    // El email de la cuenta arranca como medio de contacto EMAIL para recibir las réplicas de
    // las notificaciones. Es una copia: la persona puede editarlo o borrarlo desde sus medios.
    _conEmailDeCuenta(persona, email) {
        const mediosDeContacto = persona.mediosDeContacto ?? [];
        const emailCuenta = Usuario.normalizarEmail(email);
        const yaCargado = mediosDeContacto.some(medio =>
            medio.tipo === TipoMedioContacto.EMAIL && medio.valor?.trim().toLowerCase() === emailCuenta);
        if (yaCargado) return persona;
        return { ...persona, mediosDeContacto: [...mediosDeContacto, { tipo: TipoMedioContacto.EMAIL, valor: emailCuenta }] };
    }

    async iniciarSesion({ email, password }) {
        const usuario = await this.usuarioRepository.findByEmail(email);
        // Si el email no existe se compara igual contra un hash ficticio,
        // así la respuesta tarda lo mismo y no revela qué emails están registrados.
        const hash = usuario?.passwordHash ?? await this._obtenerHashFicticio();
        const coincide = await bcrypt.compare(password, hash);
        if (!usuario || !coincide) throw new CredencialesInvalidasError();

        return { usuario, token: this._firmar(usuario) };
    }

    // Devuelve la identidad contenida en un token válido; lanza 401 si falta, venció o fue alterado.
    verificarToken(token) {
        if (!token) throw new NoAutenticadoError();
        try {
            const payload = jwt.verify(token, this.configuracion.secreto, { algorithms: [ALGORITMO] });
            return { id: payload.sub, rol: payload.rol, actorId: payload.actorId };
        } catch {
            throw new NoAutenticadoError("La sesión es inválida o expiró. Iniciá sesión nuevamente.");
        }
    }

    async obtenerUsuario(id) {
        const usuario = await this.usuarioRepository.findById(id);
        if (!usuario) throw new NoAutenticadoError("El usuario de la sesión ya no existe.");
        return usuario;
    }

    // Inicia sesión sin pedir la contraseña: lo usa el restablecimiento, que ya validó el enlace.
    emitirSesion(usuario) {
        return { usuario, token: this._firmar(usuario) };
    }

    _firmar(usuario) {
        // Solo identificadores en el payload: el JWT se puede leer, nunca poner datos sensibles.
        return jwt.sign(
            { sub: usuario.id, rol: usuario.rol, actorId: usuario.actorId },
            this.configuracion.secreto,
            { algorithm: ALGORITMO, expiresIn: this.configuracion.expiracionSegundos },
        );
    }

    async _eliminarActor(rol, actorId) {
        try {
            if (rol === RolUsuario.COLECTIVO) await this.colectivoService.eliminarColectivo(actorId);
            else await this.colaboradorService.eliminarColaborador(actorId);
        } catch (error) {
            // Se informa el error original del registro; este queda en el log.
            console.error(`No se pudo borrar el actor ${actorId} de un registro fallido:`, error);
        }
    }

    async _obtenerHashFicticio() {
        this._hashFicticio ??= await bcrypt.hash("password-ficticia", this.configuracion.rondasHash);
        return this._hashFicticio;
    }
}

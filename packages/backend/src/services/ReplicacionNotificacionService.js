export class ReplicacionNotificacionService {
    constructor(adaptadores = new Map()) {
        this.adaptadores = adaptadores;
    }

    async replicar(notificacion, medios) {
        const utilizados = [];
        const contexto = {
            colectivo: notificacion.colectivo.nombre,
            proyecto: notificacion.perfil.proyecto.titulo,
            perfil: notificacion.perfil.nombre,
        };

        for (const medio of medios) {
            const adaptador = this.adaptadores.get(medio.tipo);
            if (!adaptador) continue;

            try {
                const aceptado = await adaptador.enviar({
                    destino: medio.valor,
                    contenido: notificacion.contenido,
                    contexto,
                });
                if (aceptado === true) utilizados.push(medio);
            } catch {
                console.warn("No se pudo confirmar la réplica externa.", {
                    notificacionId: notificacion.id,
                    medioId: medio.id,
                    tipo: medio.tipo,
                });
            }
        }

        return utilizados;
    }
}

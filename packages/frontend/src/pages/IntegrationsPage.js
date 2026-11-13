import React, { useCallback, useEffect, useState } from "react";
import { useActor } from "../hooks/useActor";
import { webhooksService } from "../services/webhooks";
import "./IntegrationsPage.css";

const EVENTOS = [
  ["postulacion.creada", "Nueva postulación"],
  ["colaboracion.aceptada", "Colaboración aceptada"],
  ["postulacion.rechazada", "Postulación rechazada"],
  ["proyecto.cerrado", "Proyecto cerrado"]
];

const inicial = {
  nombre: "",
  url: "",
  eventos: ["postulacion.creada"]
};

const fecha = (valor) =>
  valor ? new Date(valor).toLocaleString("es-AR") : "—";

export default function IntegrationsPage() {
  const { actor } = useActor();
  const colectivoId = actor?.id;

  const [webhooks, setWebhooks] = useState([]);
  const [form, setForm] = useState(inicial);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [secreto, setSecreto] = useState("");
  const [seleccionado, setSeleccionado] = useState(null);
  const [entregas, setEntregas] = useState([]);
  const [cargandoEntregas, setCargandoEntregas] = useState(false);
  const [ocupado, setOcupado] = useState(null);

  const cargar = useCallback(async () => {
    if (!colectivoId) return;
    setCargando(true);
    try {
      const datos = await webhooksService.listar(colectivoId);
      setWebhooks(Array.isArray(datos) ? datos : []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [colectivoId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const alternarEvento = (evento) => {
    setForm(actual => ({
      ...actual,
      eventos: actual.eventos.includes(evento)
        ? actual.eventos.filter(e => e !== evento)
        : [...actual.eventos, evento]
    }));
  };

  const crear = async (e) => {
    e.preventDefault();
    setError("");
    setAviso("");
    setSecreto("");

    if (!form.eventos.length) {
      setError("Seleccioná al menos un evento.");
      return;
    }

    setGuardando(true);
    try {
      const nuevo = await webhooksService.crear(colectivoId, {
        nombre: form.nombre.trim(),
        url: form.url.trim(),
        eventos: form.eventos,
        activo: true
      });
      setSecreto(nuevo.secreto || "");
      setForm(inicial);
      setAviso("Webhook creado correctamente.");
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const alternarActivo = async (webhook) => {
    setOcupado(webhook._id);
    setError("");
    try {
      await webhooksService.actualizar(colectivoId, webhook._id, {
        activo: !webhook.activo
      });
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(null);
    }
  };

  const eliminar = async (webhook) => {
    if (!window.confirm(`¿Eliminar la integración "${webhook.nombre}"?`))
      return;

    setOcupado(webhook._id);
    setError("");
    try {
      await webhooksService.eliminar(colectivoId, webhook._id);
      if (seleccionado === webhook._id) {
        setSeleccionado(null);
        setEntregas([]);
      }
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(null);
    }
  };

  const verEntregas = async (webhookId) => {
    if (seleccionado === webhookId) {
      setSeleccionado(null);
      return;
    }

    setSeleccionado(webhookId);
    setEntregas([]);
    setCargandoEntregas(true);
    setError("");
    try {
      const datos = await webhooksService.entregas(colectivoId, webhookId);
      setEntregas(Array.isArray(datos) ? datos : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargandoEntregas(false);
    }
  };

  return (
    <div className="integrations-page">
      <header className="integrations-heading">
        <div>
          <p className="integrations-eyebrow">HERRAMIENTAS DEL COLECTIVO</p>
          <h1>Integraciones</h1>
          <p>Conectá tus sistemas y recibí avisos automáticos sobre la actividad de tus proyectos.</p>
        </div>
        <span className="integrations-counter">{webhooks.length} integraciones</span>
      </header>

      {error && <div className="integrations-alert error" role="alert">{error}</div>}
      {aviso && <div className="integrations-alert success" role="status">{aviso}</div>}

      {secreto && (
        <section className="integrations-secret">
          <strong>Guardá tu secreto de firma</strong>
          <p>Se muestra una sola vez. Usalo para verificar la firma HMAC-SHA256 de las notificaciones.</p>
          <div className="integrations-secret-value">
            <code>{secreto}</code>
            <button type="button" onClick={() => navigator.clipboard.writeText(secreto)}>
              Copiar
            </button>
          </div>
          <button type="button" className="button small secondary" onClick={() => setSecreto("")}>
            Ya lo guardé
          </button>
        </section>
      )}

      <div className="integrations-grid">
        <section className="integrations-panel">
          <h2>Nueva integración</h2>
          <p>Configurá un destino HTTPS para recibir eventos.</p>

          <form onSubmit={crear}>
            <label htmlFor="webhook-nombre">Nombre</label>
            <input
              id="webhook-nombre"
              value={form.nombre}
              maxLength={100}
              onChange={e => setForm({ ...form, nombre: e.target.value })}
              placeholder="Ej. Sistema de gestión"
              required
            />

            <label htmlFor="webhook-url">URL de destino</label>
            <input
              id="webhook-url"
              type="url"
              value={form.url}
              onChange={e => setForm({ ...form, url: e.target.value })}
              placeholder="https://ejemplo.com/webhooks"
              required
            />

            <fieldset>
              <legend>Eventos que querés recibir</legend>
              {EVENTOS.map(([valor, etiqueta]) => (
                <label className="integrations-checkbox" key={valor}>
                  <input
                    type="checkbox"
                    checked={form.eventos.includes(valor)}
                    onChange={() => alternarEvento(valor)}
                  />
                  <span>{etiqueta}</span>
                </label>
              ))}
            </fieldset>

            <button className="button" disabled={guardando}>
              {guardando ? "Creando…" : "Crear integración"}
            </button>
          </form>
        </section>

        <section className="integrations-panel">
          <div className="integrations-list-heading">
            <div>
              <h2>Mis integraciones</h2>
              <p>Administrá los destinos configurados.</p>
            </div>
            <button type="button" className="button small secondary" onClick={cargar}>
              Actualizar
            </button>
          </div>

          {cargando ? (
            <p>Cargando integraciones…</p>
          ) : webhooks.length === 0 ? (
            <div className="integrations-empty">
              Todavía no configuraste ninguna integración.
            </div>
          ) : (
            <div className="integrations-list">
              {webhooks.map(webhook => (
                <article className="integrations-item" key={webhook._id}>
                  <div className="integrations-item-top">
                    <strong>{webhook.nombre}</strong>
                    <span className={webhook.activo ? "integrations-status active" : "integrations-status"}>
                      {webhook.activo ? "Activa" : "Pausada"}
                    </span>
                  </div>

                  <p className="integrations-url">{webhook.url}</p>
                  <div className="integrations-tags">
                    {(webhook.eventos || []).map(evento => (
                      <span key={evento}>
                        {EVENTOS.find(([id]) => id === evento)?.[1] || evento}
                      </span>
                    ))}
                  </div>

                  <div className="integrations-actions">
                    <button
                      type="button"
                      disabled={ocupado === webhook._id}
                      onClick={() => alternarActivo(webhook)}
                    >
                      {webhook.activo ? "Pausar" : "Activar"}
                    </button>
                    <button type="button" onClick={() => verEntregas(webhook._id)}>
                      {seleccionado === webhook._id ? "Ocultar historial" : "Ver historial"}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      disabled={ocupado === webhook._id}
                      onClick={() => eliminar(webhook)}
                    >
                      Eliminar
                    </button>
                  </div>

                  {seleccionado === webhook._id && (
                    <div className="integrations-history">
                      <h3>Últimas entregas</h3>
                      {cargandoEntregas ? (
                        <p>Cargando historial…</p>
                      ) : entregas.length === 0 ? (
                        <p>Aún no hay entregas registradas.</p>
                      ) : (
                        <div className="integrations-history-list">
                          {entregas.map(entrega => (
                            <div key={entrega.entregaId} className="integrations-delivery">
                              <div>
                                <strong>{entrega.evento}</strong>
                                <small>{fecha(entrega.createdAt)}</small>
                              </div>
                              <div>
                                <span className={`integrations-delivery-state ${entrega.estado?.toLowerCase()}`}>
                                  {entrega.estado}
                                </span>
                                <small>{entrega.intentos} intento(s)</small>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

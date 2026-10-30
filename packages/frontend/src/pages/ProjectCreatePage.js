import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { proyectosService } from "../services/api";
import { useActor } from "../hooks/useActor";
import { useAction } from "../hooks/useResource";
import {
  ActorRequired,
  Check,
  Feedback,
  Field,
  Notice,
  PageHeader,
} from "../components/UI";
import ProfileForm, {
  emptyProfile,
  profilePayload,
} from "../components/ProfileForm";

export default function ProjectCreatePage() {
  const { actor } = useActor();
  const navigate = useNavigate();
  const action = useAction();
  const [form, setForm] = useState({
    titulo: "",
    descripcion: "",
    fechaLimite: "",
    enlaceCodigoFuente: "",
    enlaceSistemaEnFuncionamiento: "",
    busquedaAbierta: true,
    busquedaAbiertaHasta: "",
  });
  const [profiles, setProfiles] = useState([]);
  const [validation, setValidation] = useState("");
  if (actor?.tipo !== "colectivo") return <ActorRequired tipo="colectivo" />;
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    setValidation("");
    if (
      profiles.some(
        (p) =>
          !p.habilidadesRequeridas.length || !p.modalidadesColaboracion.length,
      )
    ) {
      setValidation(
        "Cada perfil necesita al menos una habilidad requerida y una modalidad.",
      );
      return;
    }
    const body = {
      ...form,
      colectivoId: actor.id,
      fechaLimite: new Date(`${form.fechaLimite}T23:59:59`).toISOString(),
      busquedaAbiertaHasta: form.busquedaAbiertaHasta
        ? new Date(form.busquedaAbiertaHasta).toISOString()
        : null,
      perfiles: profiles.map(profilePayload),
    };
    const result = await action.run(() => proyectosService.crear(body));
    if (result?.ok)
      navigate(`/proyectos/${result.data.id}`, { state: { created: true } });
  }
  return (
    <>
      <PageHeader title="Una idea puede cambiarlo todo.">
        Publicá un proyecto de {actor.nombre} e invitá a la comunidad a
        construirlo.
      </PageHeader>
      <form className="form-stack" onSubmit={submit}>
        <section className="panel form-stack">
          <h2>01 · El proyecto</h2>
          <Field
            label="Título"
            required
            minLength={3}
            value={form.titulo}
            onChange={update("titulo")}
            placeholder="Dale un nombre a tu próximo impacto"
          />
          <Field
            label="Descripción"
            required
            minLength={10}
            value={form.descripcion}
            onChange={update("descripcion")}
          >
            <textarea
              rows={5}
              placeholder="¿Qué problema quieren resolver? ¿A quiénes va a ayudar?"
            />
          </Field>
          <Field
            label="Fecha límite del proyecto"
            type="date"
            required
            value={form.fechaLimite}
            onChange={update("fechaLimite")}
          />
          <div className="form-grid">
            <Field
              label="Repositorio de código"
              type="url"
              required
              value={form.enlaceCodigoFuente}
              onChange={update("enlaceCodigoFuente")}
              placeholder="https://github.com/organizacion/proyecto"
            />
            <Field
              label="Sistema en producción"
              type="url"
              required
              value={form.enlaceSistemaEnFuncionamiento}
              onChange={update("enlaceSistemaEnFuncionamiento")}
              placeholder="https://…"
            />
          </div>
          <p className="muted">
            Ambos enlaces son obligatorios para registrar el proyecto.
          </p>
        </section>
        <section className="panel form-stack">
          <h2>02 · La búsqueda</h2>
          <Check
            label="Abrir la búsqueda de colaboraciones"
            checked={form.busquedaAbierta}
            onChange={(e) =>
              setForm({ ...form, busquedaAbierta: e.target.checked })
            }
          />
          <Field
            label="Recibir postulaciones hasta (opcional)"
            type="datetime-local"
            value={form.busquedaAbiertaHasta}
            onChange={update("busquedaAbiertaHasta")}
            hint="Sin fecha, la búsqueda no vence por tiempo. Es independiente de la fecha límite del proyecto."
          />
        </section>
        <section className="panel form-stack">
          <h2>03 · Los perfiles necesarios</h2>
          <p>Podés agregar varios roles ahora o completar el equipo después.</p>
          {profiles.map((profile, index) => (
            <div className="subpanel" key={index}>
              <div className="section-heading">
                <h3>Perfil {index + 1}</h3>
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() =>
                    setProfiles(profiles.filter((_, i) => i !== index))
                  }
                >
                  Quitar perfil {index + 1}
                </button>
              </div>
              <ProfileForm
                value={profile}
                onChange={(value) =>
                  setProfiles(profiles.map((p, i) => (i === index ? value : p)))
                }
              />
            </div>
          ))}
          <div>
            <button
              type="button"
              className="button secondary"
              onClick={() => setProfiles([...profiles, { ...emptyProfile }])}
            >
              + Agregar perfil
            </button>
          </div>
        </section>
        {validation && <Notice kind="error">{validation}</Notice>}
        <Feedback action={action} />
        <div className="actions">
          <button className="button" disabled={action.pending}>
            {action.pending ? "Publicando…" : "Publicar proyecto"} ↗
          </button>
          <button
            className="text-button"
            type="button"
            onClick={() => navigate("/proyectos")}
          >
            Cancelar
          </button>
        </div>
      </form>
    </>
  );
}

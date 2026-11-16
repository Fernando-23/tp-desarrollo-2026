import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { proyectosService } from "../services/proyectos";
import { habilidadesService } from "../services/habilidades";
import { useActor } from "../hooks/useActor";
import { useResource } from "../hooks/useResource";
import { useAction } from "../hooks/useAction";
import { mensajeError } from "../services/api";
import {
  ActorRequired,
  Check,
  Field,
  PageHeader,
  Resource,
} from "../components/UI";
import ProfileForm, {
  emptyProfile,
  profilePayload,
} from "../components/ProfileForm";

const fieldLabels = {
  titulo: "Título",
  descripcion: "Descripción",
  colectivoId: "Colectivo",
  fechaLimite: "Fecha límite",
  busquedaAbierta: "Búsqueda abierta",
  busquedaAbiertaHasta: "Vencimiento de búsqueda",
  enlaceCodigoFuente: "Repositorio de código",
  enlaceSistemaEnFuncionamiento: "Sistema en producción",
  nombre: "Nombre del rol",
  cantidadHoras: "Horas de dedicación",
  unidadCompromiso: "Frecuencia",
  limiteColaboraciones: "Cupo",
  modalidadesColaboracion: "Modalidades",
  habilidadesRequeridas: "Habilidades requeridas",
  habilidadesOpcionales: "Habilidades opcionales",
};

// Errores por campo que devuelve el backend, con nombres legibles ("Perfil 2 · Cupo").
function describirErrores(errores) {
  if (!errores?.length) return undefined;
  return (
    <ul className="toast-list">
      {errores.map((error, index) => {
        const perfil = /^perfiles\.(\d+)\.(.+)$/.exec(error.campo || "");
        const campo = perfil
          ? `Perfil ${Number(perfil[1]) + 1} · ${fieldLabels[perfil[2]] || perfil[2]}`
          : fieldLabels[error.campo] || error.campo || "Proyecto";
        return (
          <li key={index}>
            {campo}: {error.mensaje}
          </li>
        );
      })}
    </ul>
  );
}

// Un solo aviso a la vez: el id fijo hace que un error nuevo reemplace al anterior
// en lugar de apilarse, y el formulario no se mueve.
const avisarError = (mensaje, errores) =>
  toast.error(mensaje, {
    id: "crear-proyecto-error",
    description: describirErrores(errores),
    duration: errores?.length ? 10000 : 6000,
  });

export default function ProjectCreatePage() {
  const { actor } = useActor();
  const navigate = useNavigate();
  const colectivoId = actor?.tipo === "colectivo" ? actor.id : null;
  const skills = useResource(
    useCallback(
      (signal) => (colectivoId ? habilidadesService.listar(signal) : []),
      [colectivoId],
    ),
  );
  const active = useRef(true);
  const profileSequence = useRef(0);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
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
  if (actor?.tipo !== "colectivo") return <ActorRequired tipo="colectivo" />;
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    if (profiles.length && (skills.loading || skills.error)) {
      avisarError(
        "Esperá a que se carguen las habilidades o reintentá su consulta antes de publicar los perfiles.",
      );
      return;
    }
    if (
      profiles.some(
        (p) =>
          !p.habilidadesRequeridas.length || !p.modalidadesColaboracion.length,
      )
    ) {
      avisarError(
        "Cada perfil necesita al menos una habilidad requerida y una modalidad.",
      );
      return;
    }
    let fallo = null;
    const result = await action.run(async () => {
      try {
        const fechaLimite = new Date(`${form.fechaLimite}T23:59:59`);
        const fechaBusqueda = form.busquedaAbiertaHasta
          ? new Date(form.busquedaAbiertaHasta)
          : null;
        if (Number.isNaN(fechaLimite.getTime()) || fechaLimite <= new Date())
          throw new Error("Elegí una fecha límite válida y futura.");
        if (
          fechaBusqueda &&
          (Number.isNaN(fechaBusqueda.getTime()) || fechaBusqueda <= new Date())
        )
          throw new Error(
            "Elegí una fecha válida y futura para el vencimiento de la búsqueda.",
          );
        for (const campo of [
          "enlaceCodigoFuente",
          "enlaceSistemaEnFuncionamiento",
        ]) {
          const enlace = form[campo].trim();
          if (enlace) {
            try {
              const url = new URL(enlace);
              if (
                !/^https?:\/\//i.test(enlace) ||
                !["http:", "https:"].includes(url.protocol)
              )
                throw new Error();
            } catch {
              throw new Error(
                `${fieldLabels[campo]} debe ser una URL HTTP(S) válida.`,
              );
            }
          }
        }
        const body = {
          ...form,
          titulo: form.titulo.trim(),
          descripcion: form.descripcion.trim(),
          colectivoId,
          enlaceCodigoFuente: form.enlaceCodigoFuente.trim() || null,
          enlaceSistemaEnFuncionamiento:
            form.enlaceSistemaEnFuncionamiento.trim() || null,
          fechaLimite: fechaLimite.toISOString(),
          busquedaAbiertaHasta: fechaBusqueda
            ? fechaBusqueda.toISOString()
            : null,
          perfiles: profiles.map(profilePayload),
        };
        return await proyectosService.crear(body);
      } catch (error) {
        fallo = error;
        throw error;
      }
    });
    if (!result?.ok && fallo && active.current) {
      avisarError(mensajeError(fallo), fallo.errores);
      return;
    }
    if (result?.ok && active.current)
      navigate(`/proyectos/${encodeURIComponent(result.data.id)}`, {
        state: { created: true },
      });
  }
  return (
    <>
      <PageHeader title="Una idea puede cambiarlo todo.">
        Publicá un proyecto de {actor.nombre} e invitá a la comunidad a
        construirlo.
      </PageHeader>
      <form
        className="form-stack"
        aria-label="Crear proyecto"
        onSubmit={submit}
      >
        <fieldset
          className="form-stack"
          disabled={action.pending}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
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
                pattern="https?://.+"
                value={form.enlaceCodigoFuente}
                onChange={update("enlaceCodigoFuente")}
                placeholder="https://github.com/colectivo/proyecto"
              />
              <Field
                label="Sistema en producción"
                type="url"
                pattern="https?://.+"
                value={form.enlaceSistemaEnFuncionamiento}
                onChange={update("enlaceSistemaEnFuncionamiento")}
                placeholder="https://…"
              />
            </div>
            <p className="muted">
              Los enlaces son opcionales. Si los agregás, usá una dirección
              http:// o https://.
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
            <p>
              Podés agregar varios roles ahora o completar el equipo después.
            </p>
            {profiles.length > 0 && (
              <Resource resource={skills}>
                {profiles.map((profile, index) => (
                  <div
                    className="subpanel"
                    role="group"
                    aria-label={`Perfil ${index + 1}`}
                    key={profile.key}
                  >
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
                      skills={skills.data || []}
                      onChange={(value) =>
                        setProfiles(
                          profiles.map((p, i) => (i === index ? value : p)),
                        )
                      }
                    />
                  </div>
                ))}
              </Resource>
            )}
            <div>
              <button
                type="button"
                className="button secondary"
                onClick={() =>
                  setProfiles([
                    ...profiles,
                    { ...emptyProfile, key: ++profileSequence.current },
                  ])
                }
              >
                + Agregar perfil
              </button>
            </div>
          </section>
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
        </fieldset>
      </form>
    </>
  );
}

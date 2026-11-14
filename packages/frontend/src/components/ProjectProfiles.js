import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { proyectosService } from "../services/proyectos";
import { useAction } from "../hooks/useResource";
import { useConfirm } from "../hooks/useConfirm";
import ProjectProfileEditor from "./ProjectProfileEditor";
import ApplicationForm from "./ApplicationForm";
import {
  Badge,
  CuposBadge,
  Empty,
  Feedback,
  Skills,
  humanize,
  isSearchOpen,
} from "./UI";

function RoleCard({ profile, searchOpen, children }) {
  return (
    <article className="panel role-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {profile.cantidadHoras} {humanize(profile.unidadCompromiso)}
          </p>
          <h3>{profile.nombre}</h3>
        </div>
        <div className="tags">
          <Badge tone={searchOpen ? "green" : ""}>
            {searchOpen
              ? "Perfil con búsqueda abierta"
              : "Perfil sin búsqueda abierta"}
          </Badge>
          <CuposBadge cupos={profile.cuposDisponibles} />
        </div>
      </div>
      <p>{profile.descripcion}</p>
      <Skills skills={profile.habilidadesRequeridas} />
      {profile.habilidadesOpcionales.length > 0 && (
        <div className="optional-skills">
          <small>También suma</small>
          <Skills skills={profile.habilidadesOpcionales} />
        </div>
      )}
      <p className="muted">
        {profile.modalidadesColaboracion.map(humanize).join(" · ")}
      </p>
      <div className="occupants">
        <h4>Personas en este rol</h4>
        {profile.postulacionesAceptadas.length ? (
          <ul>
            {profile.postulacionesAceptadas.map((p) => (
              <li key={p.id}>
                {!p.esAnonima && p.personaPublica ? (
                  <Link
                    to={`/comunidad/${encodeURIComponent(p.personaPublica.id)}`}
                  >
                    {p.personaPublica.nombreFantasia || "Ver perfil"}
                  </Link>
                ) : (
                  "Participación anónima"
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>El equipo todavía está por formarse.</p>
        )}
      </div>
      {children}
    </article>
  );
}
RoleCard.propTypes = {
  profile: PropTypes.object.isRequired,
  searchOpen: PropTypes.bool.isRequired,
  children: PropTypes.node,
};

export default function ProjectProfiles({
  project,
  actor,
  canManage,
  onSaved,
}) {
  const editable = canManage && project.estado !== "CERRADO";
  const [editing, setEditing] = useState(null);
  const action = useAction();
  const { confirm, dialog } = useConfirm(
    `${project.id}:${actor?.id || "publico"}`,
  );
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const busy = action.pending || editing !== null;

  function profileSaved(message) {
    setEditing(null);
    onSaved(message);
  }

  async function remove(profile) {
    const accepted = await confirm({
      title: "Eliminar perfil",
      message: `¿Querés eliminar el perfil “${profile.nombre}”?`,
      warning:
        "Solo se pueden eliminar perfiles sin postulaciones ni mensajes vinculados. Si tiene historial, cerrá su búsqueda para conservarlo.",
      confirmLabel: "Eliminar perfil",
      tone: "danger",
    });
    if (!accepted || !active.current) return;
    const result = await action.run(
      () => proyectosService.eliminarPerfil(project.id, profile.id),
      "",
    );
    if (result?.ok && active.current) onSaved("Perfil eliminado.");
  }

  async function toggle(profile) {
    const result = await action.run(
      () =>
        proyectosService.actualizarPerfil(project.id, profile.id, {
          busquedaAbierta: profile.busquedaAbierta === false,
        }),
      "",
    );
    if (result?.ok && active.current)
      onSaved(
        profile.busquedaAbierta === false
          ? "Búsqueda del perfil habilitada."
          : "Búsqueda del perfil cerrada.",
      );
  }

  return (
    <>
      {dialog}
      <div className="section-heading">
        <h2>Un equipo, muchas formas de aportar</h2>
        <Badge>{project.perfiles.length} perfiles</Badge>
        {editable && (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => setEditing("nuevo")}
          >
            Agregar perfil
          </button>
        )}
      </div>
      {editable && !isSearchOpen(project) && (
        <p className="muted">
          La búsqueda del proyecto está cerrada. Habilitar un perfil no abre la
          búsqueda general.
        </p>
      )}
      <Feedback action={action} />
      {editing === "nuevo" && editable && (
        <ProjectProfileEditor
          projectId={project.id}
          onCancel={() => setEditing(null)}
          onSaved={() => profileSaved("Perfil creado.")}
        />
      )}
      {project.perfiles.length ? (
        project.perfiles.map((profile) =>
          editing === profile.id && editable ? (
            <ProjectProfileEditor
              key={profile.id}
              projectId={project.id}
              profile={profile}
              onCancel={() => setEditing(null)}
              onSaved={() => profileSaved("Perfil actualizado.")}
            />
          ) : (
            <RoleCard
              key={profile.id}
              profile={profile}
              searchOpen={
                isSearchOpen(project) && profile.busquedaAbierta !== false
              }
            >
              {editable && (
                <div className="actions">
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => setEditing(profile.id)}
                    aria-label={`Editar perfil ${profile.nombre}`}
                  >
                    Editar
                  </button>
                  <button
                    className="text-button"
                    disabled={busy}
                    onClick={() => toggle(profile)}
                    aria-label={`${profile.busquedaAbierta === false ? "Abrir" : "Cerrar"} búsqueda de ${profile.nombre}`}
                  >
                    {profile.busquedaAbierta === false
                      ? "Abrir búsqueda"
                      : "Cerrar búsqueda"}
                  </button>
                  <button
                    className="text-button danger"
                    disabled={busy}
                    onClick={() => remove(profile)}
                    aria-label={`Eliminar perfil ${profile.nombre}`}
                  >
                    Eliminar
                  </button>
                </div>
              )}
              {actor?.tipo === "colaboradora" &&
                (isSearchOpen(project) && profile.busquedaAbierta !== false ? (
                  <ApplicationForm
                    key={`${project.id}:${profile.id}:${actor.id}`}
                    personaId={actor.id}
                    projectId={project.id}
                    profile={profile}
                  />
                ) : (
                  <p className="muted">
                    La búsqueda está cerrada. No se reciben nuevas
                    postulaciones.
                  </p>
                ))}
            </RoleCard>
          ),
        )
      ) : (
        <Empty title="El equipo se está definiendo">
          Todavía no hay perfiles publicados para este proyecto.
        </Empty>
      )}
    </>
  );
}
ProjectProfiles.propTypes = {
  project: PropTypes.object.isRequired,
  actor: PropTypes.object,
  canManage: PropTypes.bool.isRequired,
  onSaved: PropTypes.func.isRequired,
};

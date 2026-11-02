import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { actoresDemo } from "../services/api";
import { useActor } from "../hooks/useActor";
import { Badge, Notice, PageHeader } from "../components/UI";

export default function WorkspacePage() {
  const { actor, selectActor } = useActor();
  const location = useLocation();
  const navigate = useNavigate();
  const profiles = actoresDemo();
  function open(profile) {
    selectActor(profile);
    navigate(
      location.state?.returnTo ||
        (profile.tipo === "colectivo" ? "/mis-proyectos" : "/proyectos"),
      { replace: true },
    );
  }
  return (
    <>
      <PageHeader
        title={
          actor ? "Elegí cómo querés recorrer la demo" : "Ingresá a tu espacio"
        }
      >
        Cada perfil tiene su navegación, sus proyectos y sus mensajes.
      </PageHeader>
      <Notice>
        Usamos cuentas ficticias para la presentación. Elegí un perfil para
        simular una sesión o seguí explorando como visitante.
      </Notice>
      <div className="two-column">
        {["colaboradora", "colectivo"].map((tipo) => (
          <section className="panel" key={tipo}>
            <h2>
              {tipo === "colectivo"
                ? "Organizaciones"
                : "Personas colaboradoras"}
            </h2>
            <p>
              {tipo === "colectivo"
                ? "Publicá proyectos, revisá solicitudes e invitá a personas a colaborar."
                : "Encontrá proyectos, participá y recibí invitaciones de organizaciones."}
            </p>
            <ul className="record-list">
              {profiles
                .filter((p) => p.tipo === tipo)
                .map((profile) => (
                  <li key={profile.id}>
                    <div>
                      <strong>{profile.nombre}</strong>
                      {actor?.id === profile.id && actor.tipo === tipo && (
                        <Badge tone="green">Perfil actual</Badge>
                      )}
                    </div>
                    <button
                      className="button secondary small"
                      onClick={() => open(profile)}
                      aria-label={`Ingresar como ${profile.nombre}`}
                    >
                      Ingresar ↗
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      <section className="panel">
        <h2>Explorá a tu manera</h2>
        <p>Como visitante podés conocer los proyectos y la comunidad.</p>
        <div className="actions">
          <button
            className="button secondary"
            onClick={() => {
              selectActor(null);
              navigate("/proyectos");
            }}
          >
            Continuar como visitante
          </button>
          {!actor && (
            <Link className="button" to="/registro">
              Crear mi perfil ↗
            </Link>
          )}
          {actor && (
            <Link className="text-button" to="/mi-perfil">
              {actor.tipo === "colectivo"
                ? "Ver mi organización"
                : "Ver mi perfil"}
            </Link>
          )}
        </div>
      </section>
    </>
  );
}

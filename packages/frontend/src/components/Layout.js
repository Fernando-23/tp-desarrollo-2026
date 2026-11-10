import React, { startTransition, useEffect, useRef } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useActor } from "../hooks/useActor";

export default function Layout() {
  const { actor, selectActor, isOrganization } = useActor();
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  // Al ingresar se vuelve a la página actual (o a la que ya estaba pendiente).
  const returnTo =
    pathname === "/espacio" ? state?.returnTo : pathname + search;
  const main = useRef(null);
  useEffect(() => {
    main.current?.focus();
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <aside className="sidebar">
        <Link className="brand" to="/">
          <span className="brand-icon" aria-hidden="true">
            c<span>↗</span>
          </span>
          <span>
            código a<br />
            <strong>voluntad.</strong>
          </span>
        </Link>
        <p className="nav-caption">CONECTAMOS PARA CREAR</p>
        <nav aria-label="Navegación principal">
          <NavLink to="/proyectos">
            <span aria-hidden="true">▦</span>Explorar proyectos
          </NavLink>
          <NavLink to="/comunidad">
            <span aria-hidden="true">◎</span>Comunidad
          </NavLink>
          {isOrganization && (
            <NavLink to="/mis-proyectos">
              <span aria-hidden="true">▤</span>Mis proyectos
            </NavLink>
          )}
          {actor && (
            <>
              <NavLink to="/postulaciones">
                <span aria-hidden="true">↗</span>
                {isOrganization ? "Solicitudes recibidas" : "Mis postulaciones"}
              </NavLink>
              <NavLink to="/mensajes">
                <span aria-hidden="true">✉</span>
                {isOrganization ? "Mensajes enviados" : "Mensajes recibidos"}
              </NavLink>
              <NavLink to="/mi-perfil">
                <span aria-hidden="true">◎</span>
                {isOrganization ? "Mi colectivo" : "Mi perfil"}
              </NavLink>
            </>
          )}
        </nav>
        {!actor && (
          <div className="sidebar-note">
            <span aria-hidden="true">✳</span>
            <strong>
              Tu talento puede
              <br />
              hacer la diferencia.
            </strong>
            <p>Ideas que se transforman en impacto colectivo.</p>
            <Link to="/registro">Sumarme a la comunidad →</Link>
          </div>
        )}
        <NavLink
          className="workspace-link"
          to={actor ? "/mi-perfil" : "/espacio"}
        >
          <span className="avatar">
            {actor?.nombre?.slice(0, 1).toUpperCase() || "↗"}
          </span>
          <span>
            <strong>{actor?.nombre || "Mi espacio"}</strong>
            <small>
              {actor
                ? isOrganization
                  ? "Mi colectivo"
                  : "Mi perfil"
                : "Ingresar"}
            </small>
          </span>
        </NavLink>
      </aside>
      <div className="main-shell">
        <div className="topbar">
          <span>
            {actor
              ? `Hola, ${actor.nombre}.`
              : "Pequeñas contribuciones. Grandes cambios."}
          </span>
          <div className="actions">
            {actor ? (
              <>
                <button
                  className="text-button"
                  onClick={() => {
                    startTransition(() => {
                      selectActor(null);
                      navigate("/proyectos");
                    });
                  }}
                >
                  Cerrar sesión
                </button>
              </>
            ) : (
              <>
                <Link
                  className="button small secondary"
                  to="/espacio"
                  state={returnTo ? { returnTo } : undefined}
                >
                  Ingresar
                </Link>
                <Link to="/registro" className="button small">
                  Registrarme ↗
                </Link>
              </>
            )}
          </div>
        </div>
        <main
          id="contenido"
          ref={main}
          tabIndex={-1}
          key={`${actor?.tipo || ""}:${actor?.id || ""}`}
        >
          <Outlet />
        </main>
        <footer>
          Hecho para construir en comunidad.{" "}
          <span>Código a voluntad · DDS</span>
        </footer>
      </div>
    </div>
  );
}

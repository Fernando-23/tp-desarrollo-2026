import React, { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import { useAction } from "../hooks/useResource";
import { Feedback } from "./UI";

export default function Layout() {
  const { actor, salir, isOrganization } = useActor();
  const logout = useAction();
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
          <NavLink to="/estadisticas">
            <span aria-hidden="true">▥</span>Estadísticas
          </NavLink>
          {isOrganization && (
            <NavLink to="/mis-proyectos">
              <span aria-hidden="true">▤</span>Mis proyectos
            </NavLink>
          )}
          {isOrganization && (
            <NavLink to="/integraciones">
              <span aria-hidden="true">⚙</span>Integraciones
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
                : "Iniciar sesión"}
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
                  onClick={() => logout.run(salir, "")}
                  disabled={logout.pending}
                >
                  {logout.pending ? "Cerrando sesión…" : "Cerrar sesión"}
                </button>
              </>
            ) : (
              <>
                <Link
                  className="button small secondary"
                  to="/espacio"
                  state={returnTo ? { returnTo } : undefined}
                >
                  Iniciar sesión
                </Link>
                <Link to="/registro" className="button small">
                  Registrarme ↗
                </Link>
              </>
            )}
          </div>
          <Feedback action={logout} />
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

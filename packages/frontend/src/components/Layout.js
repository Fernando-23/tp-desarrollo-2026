import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { useActor } from "../hooks/useActor";
import { useAction } from "../hooks/useAction";
import { Feedback } from "./UI";
import MobileNavigation from "./MobileNavigation";

export default function Layout() {
  const { actor, salir, isOrganization } = useActor();
  const logout = useAction();
  const { pathname, search, state } = useLocation();
  // Al ingresar se vuelve a la página actual (o a la que ya estaba pendiente).
  const returnTo =
    pathname === "/espacio" ? state?.returnTo : pathname + search;
  const main = useRef(null);
  const menuTrigger = useRef(null);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia?.("(max-width: 760px)").matches ?? false);
  const [menuScope, setMenuScope] = useState(null);
  const actorKey = `${actor?.tipo || ""}:${actor?.id || ""}`;
  const scope = JSON.stringify([pathname, search, actorKey]);
  const menuOpen = isMobile && menuScope === scope;
  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia("(max-width: 760px)");
    const change = event => {
      setIsMobile(event.matches);
      setMenuScope(null);
    };
    setIsMobile(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    main.current?.focus();
    window.scrollTo?.(0, 0);
  }, [pathname, actorKey]);
  const navigation = (
    <>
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
          <span aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" focusable="false">
              <path d="M4 3v17h17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="7" y="12" width="3" height="5" rx="0.7" />
              <rect x="12" y="8" width="3" height="9" rx="0.7" />
              <rect x="17" y="4" width="3" height="13" rx="0.7" />
            </svg>
          </span>Estadísticas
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
    </>
  );
  return (
    <div className="app-shell">
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      {isMobile ? (menuOpen && (
        <MobileNavigation onClose={() => setMenuScope(null)} triggerRef={menuTrigger} contentRef={main}>
          {navigation}
        </MobileNavigation>
      )) : <aside className="sidebar">{navigation}</aside>}
      <div className="main-shell">
        {isMobile && (
          <header className="mobile-header">
            <button ref={menuTrigger} className="mobile-menu-button" type="button" aria-label="Abrir menú"
              aria-expanded={menuOpen} aria-controls={menuOpen ? "mobile-navigation" : undefined}
              onClick={() => setMenuScope(scope)}>
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link to="/" className="mobile-brand" aria-label="Código a voluntad, inicio">
              <span className="brand-icon" aria-hidden="true">c<span>↗</span></span>
            </Link>
            <Link to={actor ? "/mi-perfil" : "/espacio"} className="mobile-account" title={actor?.nombre || "Mi espacio"}>
              <span className="mobile-account-name">{actor?.nombre || "Mi espacio"}</span>
              <span className="avatar" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" />
                </svg>
              </span>
            </Link>
          </header>
        )}
        <div className="topbar">
          {!isMobile && <span>
            {actor
              ? `Hola, ${actor.nombre}.`
              : "Pequeñas contribuciones. Grandes cambios."}
          </span>}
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
      <Toaster
        className="app-toaster"
        position="bottom-center"
        duration={5000}
        containerAriaLabel="Notificaciones"
        toastOptions={{
          classNames: {
            toast: "app-toast",
            success: "app-toast--success",
            error: "app-toast--error",
          },
        }}
      />
    </div>
  );
}

import React from "react";
import PropTypes from "prop-types";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ActorProvider, useActor } from "./hooks/useActor";
import Layout from "./components/Layout";
import { Empty, Loading } from "./components/UI";
import ProjectsPage from "./pages/ProjectsPage";
import ProjectCreatePage from "./pages/ProjectCreatePage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import CommunityPage from "./pages/CommunityPage";
import PersonDetailPage from "./pages/PersonDetailPage";
import ProfilePage, { RegistrationPage } from "./pages/ProfilePage";
import WorkspacePage from "./pages/WorkspacePage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import ApplicationsPage from "./pages/ApplicationsPage";
import MessagesPage from "./pages/MessagesPage";
import StatisticsPage from "./pages/StatisticsPage";
import IntegrationsPage from "./pages/IntegrationsPage";
import LinkedInPanel from "./components/LinkedInPanel";
import "./App.css";

function ProfileRoute({ organizationOnly = false, collaboratorOnly = false, guestOnly = false, children }) {
  const { actor, cargando, isOrganization } = useActor();
  const location = useLocation();
  // Hasta saber si hay sesión no se decide ninguna redirección.
  if (cargando) return <Loading />;
  if (guestOnly) return actor ? <Navigate to="/mi-perfil" replace /> : children;
  if (!actor) return <Navigate to="/espacio" replace state={{ returnTo: location.pathname + location.search }} />;
  if (organizationOnly && !isOrganization) return <Navigate to="/proyectos" replace />;
  if (collaboratorOnly && isOrganization) return <Navigate to="/proyectos" replace />;
  return children;
}
ProfileRoute.propTypes = {
  organizationOnly: PropTypes.bool,
  collaboratorOnly: PropTypes.bool,
  guestOnly: PropTypes.bool,
  children: PropTypes.node.isRequired,
};

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ActorProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/proyectos" replace />} />
            <Route path="proyectos" element={<ProjectsPage />} />
            <Route
              path="mis-proyectos"
              element={
                <ProfileRoute organizationOnly>
                  <ProjectsPage ownOnly />
                </ProfileRoute>
              }
            />
            <Route
              path="mis-proyectos/nuevo"
              element={
                <ProfileRoute organizationOnly>
                  <ProjectCreatePage />
                </ProfileRoute>
              }
            />
            <Route
              path="mis-proyectos/:id"
              element={
                <ProfileRoute>
                  <ProjectDetailPage />
                </ProfileRoute>
              }
            />
            <Route
              path="mis-proyectos/:id/avance"
              element={
                <ProfileRoute>
                  <ProjectDetailPage />
                </ProfileRoute>
              }
            />
            <Route path="proyectos/:id" element={<ProjectDetailPage />} />
            <Route path="proyectos/:id/avance" element={<ProjectDetailPage />} />
            <Route
              path="integraciones"
              element={
                <ProfileRoute organizationOnly>
                  <IntegrationsPage />
                </ProfileRoute>
              }
            />
            <Route
              path="linkedin"
              element={
                <ProfileRoute>
                  <LinkedInPanel />
                </ProfileRoute>
              }
            />
            <Route path="comunidad" element={<CommunityPage />} />
            <Route path="estadisticas" element={<StatisticsPage />} />
            <Route path="comunidad/:id" element={<PersonDetailPage />} />
            <Route
              path="registro"
              element={
                <ProfileRoute guestOnly>
                  <RegistrationPage />
                </ProfileRoute>
              }
            />
            <Route path="espacio" element={<WorkspacePage />} />
            <Route path="restablecer-contrasena" element={<ResetPasswordPage />} />
            <Route
              path="mi-perfil"
              element={
                <ProfileRoute>
                  <ProfilePage />
                </ProfileRoute>
              }
            />
            <Route
              path="postulaciones"
              element={
                <ProfileRoute>
                  <ApplicationsPage />
                </ProfileRoute>
              }
            />
            <Route
              path="mensajes"
              element={
                <ProfileRoute>
                  <MessagesPage />
                </ProfileRoute>
              }
            />
            <Route
              path="*"
              element={
                <Empty
                  title="Esta página no está disponible"
                  action={
                    <Link className="button" to="/proyectos">
                      Volver a proyectos
                    </Link>
                  }
                >
                  Revisá la dirección o seguí explorando la comunidad.
                </Empty>
              }
            />
          </Route>
        </Routes>
      </ActorProvider>
    </BrowserRouter>
  );
}

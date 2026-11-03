import React, { createContext, useContext, useState } from "react";
import PropTypes from "prop-types";
import { authService, cuentaMock } from "../services/auth";

const ActorContext = createContext(null);
const SESSION_KEY = "cav.session";
function readActor() {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "iniciada"
      ? { ...cuentaMock }
      : null;
  } catch {
    return null;
  }
}

// El perfil proviene del servicio de auth; los datos de sesión son locales.
export function ActorProvider({ children }) {
  const [actor, setActor] = useState(readActor);
  const selectActor = (value) => {
    const summary = value
      ? { id: value.id, tipo: value.tipo, nombre: value.nombre }
      : null;
    setActor(summary);
    try {
      if (summary) sessionStorage.setItem(SESSION_KEY, "iniciada");
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* Selection can still be used in memory when storage is disabled. */
    }
  };
  const ingresar = async () => {
    const cuenta = await authService.ingresar();
    selectActor(cuenta);
    return cuenta;
  };
  return (
    <ActorContext.Provider
      value={{
        actor,
        selectActor,
        ingresar,
        isOrganization: actor?.tipo === "colectivo",
        isCollaborator: actor?.tipo === "colaboradora",
        canManageProject: (project) =>
          actor?.tipo === "colectivo" && project?.colectivoId === actor.id,
      }}
    >
      {children}
    </ActorContext.Provider>
  );
}
ActorProvider.propTypes = { children: PropTypes.node };
export const useActor = () => useContext(ActorContext);

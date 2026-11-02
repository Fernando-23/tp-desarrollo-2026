import React, { createContext, useContext, useState } from "react";
import PropTypes from "prop-types";
import { actoresDemo, demoActor } from "../services/api";

const ActorContext = createContext(null);
function readActor() {
  try {
    const stored = sessionStorage.getItem("cav.demo.actor");
    if (stored === null) return demoActor;
    const value = JSON.parse(stored);
    if (value === null) return null;
    return value &&
      actoresDemo().some(
        (actor) => actor.id === value.id && actor.tipo === value.tipo,
      )
      ? value
      : demoActor;
  } catch {
    return demoActor;
  }
}

// Solo recuerda la selección del perfil ficticio de la presentación.
export function ActorProvider({ children }) {
  const [actor, setActor] = useState(readActor);
  const selectActor = (value) => {
    const summary = value
      ? { id: value.id, tipo: value.tipo, nombre: value.nombre }
      : null;
    setActor(summary);
    try {
      sessionStorage.setItem("cav.demo.actor", JSON.stringify(summary));
    } catch {
      /* Selection can still be used in memory when storage is disabled. */
    }
  };
  return (
    <ActorContext.Provider
      value={{
        actor,
        selectActor,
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

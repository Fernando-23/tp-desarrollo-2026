import React, {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";
import { useLocation, useNavigate } from "react-router-dom";
import { authService } from "../services/auth";
import { colectivosService } from "../services/colectivos";
import { colaboradoresService } from "../services/colaboradores";
import { onUnauthorized } from "../services/http";
import { personName } from "../components/UI";

const ActorContext = createContext(null);
const TIPOS = { COLECTIVO: "colectivo", COLABORADORA: "colaboradora" };

// Convierte el usuario de la sesión en el actor que usan las vistas.
async function actorDesde(usuario, signal) {
  const tipo = TIPOS[usuario?.rol];
  if (!tipo || typeof usuario.actorId !== "string")
    throw new Error("El servidor no devolvió una sesión válida.");
  const perfil =
    tipo === "colectivo"
      ? await colectivosService.obtener(usuario.actorId, signal)
      : await colaboradoresService.obtener(usuario.actorId, signal);
  return {
    id: usuario.actorId,
    tipo,
    nombre: tipo === "colectivo" ? perfil.nombre : personName(perfil),
  };
}

const resumen = (value) =>
  value ? { id: value.id, tipo: value.tipo, nombre: value.nombre } : null;

// La sesión la define la cookie del backend; acá solo se guarda su resumen.
export function ActorProvider({ children }) {
  const [actor, setActor] = useState(null);
  const [cargando, setCargando] = useState(true);
  const selectActor = (value) => setActor(resumen(value));

  // Al abrir la app se recupera la sesión que haya quedado en la cookie.
  useEffect(() => {
    const controller = new AbortController();
    authService
      .sesion(controller.signal)
      .then((usuario) => usuario && actorDesde(usuario, controller.signal))
      .then((cuenta) => {
        // Si mientras tanto alguien ingresó, se respeta esa sesión.
        if (!controller.signal.aborted && cuenta)
          setActor((actual) => actual || resumen(cuenta));
      })
      .catch(() => {
        /* Sin una sesión utilizable se navega como visitante. */
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });
    return () => controller.abort();
  }, []);

  const navigate = useNavigate();
  const location = useLocation();
  // Si el backend responde 401, la sesión venció: se descarta y se pide ingresar.
  const handleUnauthorized = useRef(null);
  handleUnauthorized.current = () => {
    selectActor(null);
    if (location.pathname === "/espacio") return;
    navigate("/espacio", {
      replace: true,
      state: { returnTo: location.pathname + location.search },
    });
  };
  useEffect(() => onUnauthorized(() => handleUnauthorized.current()), []);

  const ingresar = async (email, password) => {
    const cuenta = await actorDesde(
      await authService.ingresar(email, password),
    );
    selectActor(cuenta);
    return cuenta;
  };
  // Con la sesión nueva, la ruta de registro (solo para visitantes) lleva a /mi-perfil.
  const registrar = async (datos) => {
    const cuenta = await actorDesde(await authService.registrar(datos));
    selectActor(cuenta);
    return cuenta;
  };
  // El enlace del email ya identifica al usuario: al cambiar la contraseña queda adentro.
  const restablecerContrasena = async (token, password) => {
    const cuenta = await actorDesde(
      await authService.restablecerContrasena(token, password),
    );
    selectActor(cuenta);
    return cuenta;
  };
  // La cookie se borra en el backend; recién ahí se descarta la sesión local.
  // Se sale junto con la navegación para que ninguna ruta privada alcance a
  // redirigir a /espacio en el medio.
  const salir = async () => {
    await authService.salir();
    startTransition(() => {
      selectActor(null);
      navigate("/proyectos");
    });
  };
  return (
    <ActorContext.Provider
      value={{
        actor,
        cargando,
        selectActor,
        ingresar,
        registrar,
        restablecerContrasena,
        salir,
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

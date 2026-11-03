import {
  colectivos,
  habilidades,
  mensajes,
  personas,
  postulaciones,
  proyectos,
} from "./mockData";

// Misma interfaz de servicios que el frontend conectado, sin solicitudes HTTP.
const copy = (value) => JSON.parse(JSON.stringify(value));
const db = copy({
  colectivos,
  habilidades,
  mensajes,
  personas,
  postulaciones,
  proyectos,
});
let sequence = 0;
const newId = () => `registro-${Date.now()}-${++sequence}`;
const now = () => new Date().toISOString();
const response = (value) => Promise.resolve(copy(value));

function find(collection, id) {
  const item = collection.find((value) => value.id === id);
  if (!item) throw new Error("No encontramos ese registro.");
  return item;
}

function personView(person) {
  const { mediosDeContacto, ...publicData } = person;
  return publicData;
}

function applicationView(application, isOrg = false) {
  const accepted = application.estado === "ACEPTADA";
  return {
    ...application,
    personaId: isOrg
      ? accepted
        ? application.personaId
        : null
      : application.esAnonima
        ? null
        : application.personaId,
    ...(isOrg && {
      // Extensión del mock: el backend aún no entrega este resumen previo.
      resumenEvaluacion: {
        habilidades: find(db.personas, application.personaId).habilidades.map(
          ({ codigo, titulo }) => ({ codigo, titulo }),
        ),
      },
      personaColaboradora: accepted
        ? find(db.personas, application.personaId)
        : null,
    }),
  };
}

function projectView(project) {
  return {
    ...project,
    colectivo: find(db.colectivos, project.colectivoId).nombre,
    perfiles: project.perfiles.map((profile) => ({
      ...profile,
      postulacionesAceptadas: db.postulaciones
        .filter(
          (p) =>
            p.proyectoId === project.id &&
            p.perfilId === profile.id &&
            p.estado === "ACEPTADA",
        )
        .map((p) => applicationView(p)),
    })),
  };
}

function compatible(person, profile) {
  return profile.habilidadesRequeridas.every((code) =>
    person.habilidades.some((h) => h.codigo === code),
  );
}

function isOpen(project) {
  return (
    project.estado !== "CERRADO" &&
    project.busquedaAbierta &&
    (!project.busquedaAbiertaHasta ||
      new Date(project.busquedaAbiertaHasta) > new Date())
  );
}

function ownedProject(id, orgId) {
  const project = find(db.proyectos, id);
  find(db.colectivos, orgId);
  if (project.colectivoId !== orgId)
    throw new Error("Solo podés gestionar los proyectos de tu colectivo.");
  return project;
}

export const mensajeError = (error) =>
  error.message || "No pudimos completar la operación.";

export const habilidadesService = {
  listar: () => response(db.habilidades),
};

export const colectivosService = {
  obtener: (id) => response(find(db.colectivos, id)),
  // Edición local del mock; todavía no existe un PATCH de colectivos en la API.
  actualizar: (id, body) => {
    const colectivo = find(db.colectivos, id);
    const fields = Object.keys(body);
    if (
      !fields.length ||
      fields.some((key) => !["nombre", "descripcion", "ciudad"].includes(key))
    )
      throw new Error("Solo podés editar nombre, descripción y ciudad.");
    const changes = {};
    for (const key of fields) {
      if (typeof body[key] !== "string")
        throw new Error("Los datos del colectivo deben ser texto.");
      changes[key] = body[key].trim();
    }
    if (changes.nombre !== undefined && changes.nombre.length < 3)
      throw new Error("El nombre debe tener al menos 3 caracteres.");
    if (changes.descripcion !== undefined && changes.descripcion.length < 10)
      throw new Error("La descripción debe tener al menos 10 caracteres.");
    if (changes.ciudad && changes.ciudad.length < 3)
      throw new Error(
        "La ciudad debe tener al menos 3 caracteres o quedar vacía.",
      );
    if (changes.ciudad === "") changes.ciudad = null;
    Object.assign(colectivo, changes);
    return response(colectivo);
  },
  crear: (body) => {
    const colectivo = {
      ...copy(body),
      id: newId(),
      tipo: { nombre: body.tipo },
    };
    db.colectivos.push(colectivo);
    return response(colectivo);
  },
};

export const colaboradoresService = {
  listar: () => response(db.personas.map(personView)),
  obtener: (id) => response(personView(find(db.personas, id))),
  crear: (body) => {
    const person = {
      pronombres: [],
      cuentas: [],
      aceptaMensajeriaInterna: false,
      ...copy(body),
      id: newId(),
      habilidades: db.habilidades.filter((h) =>
        body.habilidades.includes(h.codigo),
      ),
      mediosDeContacto: (body.mediosDeContacto || []).map((c) => ({
        ...c,
        id: newId(),
      })),
    };
    db.personas.push(person);
    return response(personView(person));
  },
  actualizar: (id, body) => {
    const person = find(db.personas, id);
    Object.assign(person, copy(body));
    return response(personView(person));
  },
  cuentas: (id, body) => {
    const person = find(db.personas, id);
    person.cuentas.push(copy(body));
    return response(personView(person));
  },
  quitarCuenta: (id, account) => {
    const person = find(db.personas, id);
    person.cuentas = person.cuentas.filter(
      (c) =>
        c.tipo !== account.tipo || c.nombreUsuario !== account.nombreUsuario,
    );
    return response(personView(person));
  },
};

export const contactosService = {
  listar: (id) => response(find(db.personas, id).mediosDeContacto),
  guardar: (id, body, contactId) => {
    const contacts = find(db.personas, id).mediosDeContacto;
    const contact = contactId ? find(contacts, contactId) : { id: newId() };
    Object.assign(contact, copy(body));
    if (!contactId) contacts.push(contact);
    return response(contact);
  },
  eliminar: (id, contactId) => {
    const person = find(db.personas, id);
    person.mediosDeContacto = person.mediosDeContacto.filter(
      (c) => c.id !== contactId,
    );
    return response(null);
  },
};

export const proyectosService = {
  listar: () => response(db.proyectos.map(projectView)),
  obtener: (id) => response(projectView(find(db.proyectos, id))),
  compatibles: (id) => {
    const person = find(db.personas, id);
    return response(
      db.proyectos
        .filter(
          (p) => isOpen(p) && p.perfiles.some((r) => compatible(person, r)),
        )
        .map(projectView),
    );
  },
  personasCompatibles: (projectId, profileId) => {
    const profile = find(find(db.proyectos, projectId).perfiles, profileId);
    return response(
      db.personas.filter((p) => compatible(p, profile)).map(personView),
    );
  },
  crear: (body) => {
    const project = {
      ...copy(body),
      id: newId(),
      colectivo: find(db.colectivos, body.colectivoId).nombre,
      estado: "PUBLICADO",
      fechaAlta: now(),
      porcentajeAvance: 0,
      logros: [],
      perfiles: body.perfiles.map((p) => ({ ...copy(p), id: newId() })),
    };
    db.proyectos.push(project);
    return response(projectView(project));
  },
  cerrar: (id, orgId) => {
    const project = ownedProject(id, orgId);
    Object.assign(project, {
      estado: "CERRADO",
      busquedaAbierta: false,
      fechaCierre: now(),
    });
    return response(projectView(project));
  },
  guardarPerfil: (id, body, profileId, orgId) => {
    const project = ownedProject(id, orgId);
    const profile = profileId
      ? find(project.perfiles, profileId)
      : { id: newId() };
    Object.assign(profile, copy(body));
    if (!profileId) project.perfiles.push(profile);
    return response(profile);
  },
  eliminarPerfil: (id, profileId, orgId) => {
    const project = ownedProject(id, orgId);
    project.perfiles = project.perfiles.filter((p) => p.id !== profileId);
    db.postulaciones = db.postulaciones.filter(
      (p) => p.proyectoId !== id || p.perfilId !== profileId,
    );
    return response(null);
  },
};

export const postulacionesService = {
  listar: (actor) => {
    const isOrg = actor.tipo === "colectivo";
    const applications = db.postulaciones.filter((p) =>
      isOrg
        ? find(db.proyectos, p.proyectoId).colectivoId === actor.id
        : p.personaId === actor.id,
    );
    // La bandeja privada conserva la identidad; las vistas públicas ocultan el anonimato.
    return response(
      applications.map((p) =>
        isOrg
          ? applicationView(p, true)
          : { ...applicationView(p), personaId: actor.id },
      ),
    );
  },
  crear: (personId, body) => {
    find(db.personas, personId);
    const project = find(db.proyectos, body.proyectoId);
    find(project.perfiles, body.perfilId);
    if (!isOpen(project))
      throw new Error("Este proyecto no recibe nuevas postulaciones.");
    if (
      db.postulaciones.some(
        (p) =>
          p.personaId === personId &&
          p.perfilId === body.perfilId &&
          ["PENDIENTE", "ACEPTADA"].includes(p.estado),
      )
    )
      throw new Error(
        "Ya tenés una postulación pendiente o aceptada para este perfil.",
      );
    const application = {
      ...copy(body),
      id: newId(),
      personaId: personId,
      estado: "PENDIENTE",
      fechaPostulacion: now(),
      fechaRevision: null,
      fechaBaja: null,
      origenBaja: null,
    };
    db.postulaciones.push(application);
    return response(applicationView(application));
  },
  revisar: (orgId, id, decision) => {
    const application = find(db.postulaciones, id);
    const project = find(db.proyectos, application.proyectoId);
    if (project.colectivoId !== orgId)
      throw new Error(
        "Elegí el colectivo de este proyecto para revisar la postulación.",
      );
    if (application.estado !== "PENDIENTE")
      throw new Error("Esta postulación ya fue revisada.");
    const profile = find(project.perfiles, application.perfilId);
    const count = db.postulaciones.filter(
      (p) => p.perfilId === profile.id && p.estado === "ACEPTADA",
    ).length;
    if (
      decision === "aceptacion" &&
      profile.limiteColaboraciones &&
      count >= profile.limiteColaboraciones
    )
      throw new Error("El perfil ya tiene todos sus cupos ocupados.");
    Object.assign(application, {
      estado: decision === "aceptacion" ? "ACEPTADA" : "RECHAZADA",
      fechaRevision: now(),
    });
    return response(applicationView(application, true));
  },
  baja: (actor, projectId, personId) => {
    const isOrg = actor.tipo === "colectivo";
    const project = find(db.proyectos, projectId);
    if (isOrg && project.colectivoId !== actor.id)
      throw new Error(
        "Elegí el colectivo de este proyecto para dar de baja una participación.",
      );
    const accepted = db.postulaciones.filter(
      (p) =>
        p.proyectoId === projectId &&
        p.personaId === (isOrg ? personId : actor.id) &&
        p.estado === "ACEPTADA",
    );
    if (!accepted.length)
      throw new Error(
        "No hay participaciones aceptadas para dar de baja en este proyecto.",
      );
    accepted.forEach((p) =>
      Object.assign(p, {
        estado: "BAJA",
        fechaBaja: now(),
        origenBaja: isOrg ? "COLECTIVO" : "PERSONA_COLABORADORA",
      }),
    );
    return response(accepted.map((p) => applicationView(p, isOrg)));
  },
};

export const mensajesService = {
  listar: (actor) =>
    response(
      db.mensajes.filter((m) =>
        actor.tipo === "colectivo"
          ? m.colectivoId === actor.id
          : m.personaId === actor.id,
      ),
    ),
  enviar: (orgId, body) => {
    const project = ownedProject(body.proyectoId, orgId);
    const profile = find(project.perfiles, body.perfilId);
    const person = find(db.personas, body.personaId);
    if (
      !isOpen(project) ||
      !person.aceptaMensajeriaInterna ||
      !compatible(person, profile)
    )
      throw new Error(
        "Elegí una persona compatible que acepte mensajes y un proyecto con búsqueda abierta.",
      );
    const message = {
      ...copy(body),
      id: newId(),
      colectivoId: orgId,
      fecha: now(),
    };
    db.mensajes.unshift(message);
    return response(message);
  },
};

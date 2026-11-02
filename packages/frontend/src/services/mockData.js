// Datos ficticios de la presentación. Se vuelven a cargar al refrescar la página.
export const habilidades = [
  { codigo: "javascript", titulo: "JavaScript" },
  { codigo: "react", titulo: "React" },
  { codigo: "python", titulo: "Python" },
  { codigo: "diseno_ux", titulo: "Diseño UX" },
  { codigo: "node", titulo: "Node.js" },
  { codigo: "accesibilidad", titulo: "Accesibilidad" },
];

export const colectivos = [
  {
    id: "colectivo-sur",
    nombre: "Colectivo Sur",
    descripcion:
      "Conectamos tecnología y solidaridad para acompañar a los barrios y sus organizaciones.",
    tipo: { nombre: "ong" },
    pais: "Argentina",
    provincia: "Buenos Aires",
    ciudad: "Avellaneda",
  },
  {
    id: "fundacion-semilla",
    nombre: "Fundación Semilla",
    descripcion:
      "Impulsamos el acceso a la educación y el cuidado del ambiente con herramientas abiertas.",
    tipo: { nombre: "fundacion" },
    pais: "Argentina",
    provincia: "Córdoba",
    ciudad: "Córdoba",
  },
];

function persona(id, nombre, apellido, presentacion, skills, pronombres) {
  return {
    id,
    nombre,
    apellido,
    nombreFantasia: `${nombre} ${apellido}`,
    presentacion,
    pronombres,
    habilidades: habilidades.filter((h) => skills.includes(h.codigo)),
    aceptaMensajeriaInterna: true,
    cuentas: [
      { tipo: "GITHUB", nombreUsuario: `${nombre.toLowerCase()}-demo` },
    ],
    mediosDeContacto: [
      {
        id: `email-${id}`,
        tipo: "EMAIL",
        valor: `${nombre.toLowerCase()}@example.org`,
      },
    ],
  };
}

export const personas = [
  persona(
    "persona-ada",
    "Ada",
    "García",
    "Desarrolladora frontend. Me entusiasma crear interfaces accesibles para proyectos con impacto social.",
    ["javascript", "react", "accesibilidad"],
    ["ella"],
  ),
  persona(
    "persona-bruno",
    "Bruno",
    "Pérez",
    "Desarrollo herramientas con JavaScript y Node.js. Quiero aportar a iniciativas de mi barrio.",
    ["javascript", "react", "node"],
    ["él"],
  ),
  persona(
    "persona-camila",
    "Camila",
    "Torres",
    "Diseño experiencias simples e inclusivas. Me gusta investigar y trabajar en equipo.",
    ["diseno_ux", "accesibilidad"],
    ["ella"],
  ),
  persona(
    "persona-diego",
    "Diego",
    "Luna",
    "Trabajo con datos y Python para ayudar a organizaciones a tomar mejores decisiones.",
    ["python", "node"],
    ["él"],
  ),
];

function perfil(id, nombre, descripcion, requeridas, opcionales = []) {
  return {
    id,
    nombre,
    descripcion,
    cantidadHoras: 4,
    unidadCompromiso: "HORAS_SEMANALES",
    limiteColaboraciones: 3,
    modalidadesColaboracion: ["GRATUITA"],
    habilidadesRequeridas: requeridas,
    habilidadesOpcionales: opcionales,
  };
}

export const proyectos = [
  {
    id: "red-solidaria",
    colectivoId: "colectivo-sur",
    titulo: "Red solidaria del barrio",
    descripcion:
      "Una plataforma para conectar comedores, donantes y personas voluntarias. Queremos que cada aporte llegue a quienes más lo necesitan.",
    porcentajeAvance: 65,
    logros: [
      "Relevamos las necesidades de ocho comedores.",
      "Terminamos el diseño de la plataforma.",
      "Estamos construyendo el catálogo de donaciones.",
    ],
    perfiles: [
      perfil(
        "red-frontend",
        "Desarrollo frontend",
        "Crear una interfaz clara y accesible para publicar y encontrar donaciones.",
        ["react"],
        ["javascript", "accesibilidad"],
      ),
      perfil(
        "red-diseno",
        "Diseño de experiencia",
        "Diseñar los recorridos de donantes y organizaciones junto a la comunidad.",
        ["diseno_ux"],
        ["accesibilidad"],
      ),
    ],
  },
  {
    id: "aula-abierta",
    colectivoId: "fundacion-semilla",
    titulo: "Aula abierta para todos",
    descripcion:
      "Construimos un espacio de aprendizaje gratuito para compartir talleres, materiales y oportunidades de formación digital.",
    porcentajeAvance: 40,
    logros: [
      "Organizamos los primeros cinco talleres.",
      "Publicamos el prototipo del aula virtual.",
    ],
    perfiles: [
      perfil(
        "aula-frontend",
        "Desarrollo de la plataforma",
        "Construir el catálogo de talleres y la inscripción a las clases abiertas.",
        ["react"],
        ["javascript"],
      ),
      perfil(
        "aula-datos",
        "Análisis de datos",
        "Organizar los datos de participación para mejorar la oferta de talleres.",
        ["python"],
      ),
    ],
  },
  {
    id: "mapa-verde",
    colectivoId: "fundacion-semilla",
    titulo: "Mapa verde de la ciudad",
    descripcion:
      "Un mapa colaborativo de puntos de reciclaje, huertas y espacios verdes para acercar hábitos sustentables a más personas.",
    porcentajeAvance: 20,
    logros: [
      "Identificamos veinte puntos de reciclaje.",
      "Definimos las primeras pantallas con vecinos del barrio.",
    ],
    perfiles: [
      perfil(
        "mapa-backend",
        "Desarrollo backend",
        "Preparar los datos y las búsquedas de puntos verdes de la ciudad.",
        ["node"],
        ["javascript"],
      ),
    ],
  },
  {
    id: "biblioteca-barrial",
    colectivoId: "colectivo-sur",
    titulo: "Biblioteca en comunidad",
    descripcion:
      "Digitalizamos el catálogo de una biblioteca popular para que más vecinos puedan descubrir libros y participar de sus actividades.",
    estado: "CERRADO",
    busquedaAbierta: false,
    porcentajeAvance: 100,
    logros: [
      "Digitalizamos más de quinientos libros.",
      "Entregamos el catálogo y capacitamos al equipo de la biblioteca.",
    ],
    perfiles: [
      perfil(
        "biblioteca-diseno",
        "Diseño del catálogo",
        "Diseñar una experiencia de búsqueda sencilla para todas las edades.",
        ["diseno_ux"],
      ),
    ],
  },
].map((p) => ({
  estado: "PUBLICADO",
  busquedaAbierta: true,
  busquedaAbiertaHasta: null,
  fechaAlta: "2026-10-01T12:00:00Z",
  fechaLimite: "2030-12-31T12:00:00Z",
  enlaceCodigoFuente: "https://example.org/repositorio-demo",
  enlaceSistemaEnFuncionamiento: "https://example.org/sistema-demo",
  ...p,
  colectivo: colectivos.find((c) => c.id === p.colectivoId).nombre,
}));

export const postulaciones = [
  [
    "postulacion-8",
    "persona-ada",
    "mapa-verde",
    "mapa-backend",
    "PENDIENTE",
    false,
  ],
  [
    "postulacion-9",
    "persona-ada",
    "biblioteca-barrial",
    "biblioteca-diseno",
    "RECHAZADA",
    false,
  ],
  [
    "postulacion-1",
    "persona-ada",
    "red-solidaria",
    "red-frontend",
    "ACEPTADA",
    false,
  ],
  [
    "postulacion-2",
    "persona-ada",
    "aula-abierta",
    "aula-frontend",
    "ACEPTADA",
    false,
  ],
  [
    "postulacion-3",
    "persona-bruno",
    "red-solidaria",
    "red-frontend",
    "PENDIENTE",
    false,
  ],
  [
    "postulacion-4",
    "persona-camila",
    "red-solidaria",
    "red-diseno",
    "ACEPTADA",
    true,
  ],
  [
    "postulacion-5",
    "persona-diego",
    "red-solidaria",
    "red-frontend",
    "RECHAZADA",
    false,
  ],
  [
    "postulacion-6",
    "persona-bruno",
    "biblioteca-barrial",
    "biblioteca-diseno",
    "BAJA",
    false,
  ],
  [
    "postulacion-7",
    "persona-diego",
    "aula-abierta",
    "aula-datos",
    "PENDIENTE",
    false,
  ],
].map(([id, personaId, proyectoId, perfilId, estado, esAnonima]) => ({
  id,
  personaId,
  proyectoId,
  perfilId,
  estado,
  esAnonima,
  fechaPostulacion: "2026-10-20T12:00:00Z",
  fechaRevision: estado === "PENDIENTE" ? null : "2026-10-22T12:00:00Z",
  fechaBaja: estado === "BAJA" ? "2026-10-24T12:00:00Z" : null,
  origenBaja: estado === "BAJA" ? "PERSONA_COLABORADORA" : null,
}));

export const mensajes = [
  {
    id: "mensaje-1",
    colectivoId: "colectivo-sur",
    personaId: "persona-ada",
    proyectoId: "red-solidaria",
    perfilId: "red-frontend",
    fecha: "2026-10-25T14:30:00Z",
    contenido:
      "¡Hola Ada! Nos encantó tu perfil. Estamos preparando la próxima versión de Red solidaria y nos gustaría construirla con vos. ¿Te sumás al encuentro del equipo?",
  },
  {
    id: "mensaje-2",
    colectivoId: "fundacion-semilla",
    personaId: "persona-ada",
    proyectoId: "aula-abierta",
    perfilId: "aula-frontend",
    fecha: "2026-10-26T10:00:00Z",
    contenido:
      "Gracias por sumarte a Aula abierta. Ya tenemos listo el prototipo y queremos compartir las primeras ideas para el catálogo de talleres.",
  },
  {
    id: "mensaje-3",
    colectivoId: "colectivo-sur",
    personaId: "persona-bruno",
    proyectoId: "red-solidaria",
    perfilId: "red-frontend",
    fecha: "2026-10-27T16:00:00Z",
    contenido:
      "¡Hola Bruno! Vimos tus habilidades y creemos que podrías aportar mucho al equipo. Te invitamos a conocer nuestra red de comedores.",
  },
];

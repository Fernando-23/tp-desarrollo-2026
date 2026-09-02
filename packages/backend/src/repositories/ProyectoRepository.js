const proyectosDb = [];

export const guardar = (proyecto) => {
  proyectosDb.push(proyecto);
  return proyecto;
};

export const buscarTodos = () => proyectosDb;
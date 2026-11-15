// Mock de axios para los tests de pantallas: axios.request es el jest.fn que cada test configura y verifica.
// Los tests describen cada página del catálogo (/proyectos, /buscador, /compatibles con ?pagina=) como un array;
// el cliente la envuelve como la responde el backend: { items, total, pagina, limite, totalPaginas }.
export function crearAxiosMock() {
  const request = jest.fn();
  const catalogoPaginado = /^proyectos(\/buscador|\/compatibles)?\?/;
  const paginar = config => Promise.resolve(request(config)).then(res => {
    const params = new URLSearchParams(config.url.split("?")[1]);
    if (!res || !Array.isArray(res.data) || !catalogoPaginado.test(config.url) || !params.has("pagina")) return res;
    const limite = Number(params.get("limite"));
    return {
      ...res,
      data: { items: res.data, total: res.data.length, pagina: Number(params.get("pagina")), limite, totalPaginas: Math.ceil(res.data.length / limite) },
    };
  });
  return {
    create: jest.fn(() => ({ request: paginar })),
    request,
    isCancel: error => error.code === "ERR_CANCELED",
  };
}

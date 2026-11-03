const { createProxyMiddleware } = require("http-proxy-middleware");

// CRA carga este archivo en Node; no forma parte del código del navegador.
module.exports = function setupProxy(app) {
  const target = process.env.BACKEND_PROXY_TARGET;
  if (!target) return;

  app.use(
    "/api",
    createProxyMiddleware({
      target,
      changeOrigin: true,
    }),
  );
};

import React, { useCallback } from "react";
import { Link } from "react-router-dom";
import { useActor } from "../hooks/useActor";
import { useResource } from "../hooks/useResource";
import { PageHeader, Resource } from "../components/UI";
import { estadisticasService } from "../services/estadisticas";
import "./StatisticsPage.css";

const numero = (valor) =>
  new Intl.NumberFormat("es-AR").format(valor ?? 0);

const etiquetaEstado = (estado) =>
  String(estado || "SIN_ESTADO")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (letra) => letra.toUpperCase());

function Indicadores({ totales, propio = false }) {
  const items = propio
    ? [
        ["Mis proyectos", totales?.proyectos],
        ["Postulaciones recibidas", totales?.postulaciones],
      ]
    : [
        ["Proyectos", totales?.proyectos],
        ["Colectivos", totales?.colectivos],
        ["Colaboradores", totales?.colaboradores],
        ["Postulaciones", totales?.postulaciones],
      ];

  return (
    <div className={`stats-metrics ${propio ? "stats-metrics-own" : ""}`}>
      {items.map(([titulo, valor]) => (
        <article className="stats-metric" key={titulo}>
          <span>{titulo}</span>
          <strong>{numero(valor)}</strong>
        </article>
      ))}
    </div>
  );
}

function Barras({ titulo, datos = [], campo = "estado", limite }) {
  const filas = limite ? datos.slice(0, limite) : datos;
  const maximo = Math.max(1, ...filas.map((fila) => fila.cantidad));

  return (
    <section className="stats-widget">
      <h3>{titulo}</h3>
      {!filas.length ? (
        <p className="stats-no-data">Todavía no hay datos para mostrar.</p>
      ) : (
        <div className="stats-bar-list">
          {filas.map((fila, index) => {
            const nombre = campo === "estado"
              ? etiquetaEstado(fila.estado)
              : fila[campo] || "Sin nombre";

            return (
              <div className="stats-bar-row" key={`${nombre}-${index}`}>
                <div className="stats-bar-info">
                  <span title={nombre}>{nombre}</span>
                  <strong>{numero(fila.cantidad)}</strong>
                </div>
                <div className="stats-bar-track">
                  <div
                    className="stats-bar-fill"
                    style={{
                      width: `${(fila.cantidad / maximo) * 100}%`,
                      backgroundColor: campo === "estado"
                        ? ({
                            ACEPTADA: "#83bb50",
                            RECHAZADA: "#e47c84",
                            BAJA: "#e6ad55",
                            PENDIENTE: "#6346c8",
                          }[fila.estado] || "#5aa6c7")
                        : "#83bb50",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Circular({ titulo, datos = [] }) {
  const total = datos.reduce((suma, fila) => suma + fila.cantidad, 0);
  const colores = ["#8dbf54", "#6346c8", "#e6ad55", "#5aa6c7", "#e47c84"];

  let acumulado = 0;
  const segmentos = datos.map((fila, index) => {
    const inicio = acumulado;
    acumulado += total ? (fila.cantidad / total) * 100 : 0;

    return `${colores[index % colores.length]} ${inicio}% ${acumulado}%`;
  });

  return (
    <section className="stats-widget">
      <h3>{titulo}</h3>
      {!total ? (
        <p className="stats-no-data">Todavía no hay proyectos.</p>
      ) : (
        <div className="stats-donut-content">
          <div
            className="stats-donut"
            role="img"
            aria-label={datos.map(fila =>
              `${etiquetaEstado(fila.estado)}: ${fila.cantidad}`
            ).join(", ")}
            style={{
              background: `conic-gradient(${segmentos.join(", ")})`,
            }}
          >
            <div className="stats-donut-center">
              <strong>{numero(total)}</strong>
              <span>proyectos</span>
            </div>
          </div>
          <div className="stats-legend">
            {datos.map((fila, index) => (
              <div className="stats-legend-row" key={fila.estado}>
                <span
                  className="stats-legend-dot"
                  style={{ background: colores[index % colores.length] }}
                />
                <span>{etiquetaEstado(fila.estado)}</span>
                <strong>
                  {numero(fila.cantidad)}
                  <small className="stats-percent">
                    {` (${Math.round((fila.cantidad / total) * 100)}%)`}
                  </small>
                </strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function EstadisticasColectivo({ colectivoId }) {
  const estadisticas = useResource(
    useCallback(
      (signal) => estadisticasService.porColectivo(colectivoId, signal),
      [colectivoId]
    )
  );

  return (
    <section className="stats-section">
      <div className="stats-section-heading">
        <div>
          <p className="eyebrow">TU IMPACTO</p>
          <h2>Mi colectivo</h2>
        </div>
      </div>

      <Resource resource={estadisticas}>
        {estadisticas.data && (
          <>
            <Indicadores totales={estadisticas.data.totales} propio />

            {estadisticas.data.totales?.proyectos === 0 ? (
              <div className="stats-empty-action">
                <div>
                  <strong>Tu próximo proyecto empieza acá</strong>
                  <p>Publicá tu primer proyecto para empezar a medir su impacto.</p>
                </div>
                <Link className="button small" to="/proyectos/nuevo">
                  Crear proyecto ↗
                </Link>
              </div>
            ) : (
              <div className="stats-charts">
                <Circular
                  titulo="Estado de mis proyectos"
                  datos={estadisticas.data.proyectosPorEstado}
                />
                <Barras
                  titulo="Estado de postulaciones"
                  datos={estadisticas.data.postulacionesPorEstado}
                />
              </div>
            )}
          </>
        )}
      </Resource>
    </section>
  );
}

function EstadisticasGlobales() {
  const globales = useResource(
    useCallback(
      (signal) => estadisticasService.globales(signal),
      []
    )
  );

  return (
    <section className="stats-section stats-global-section">
      <div className="stats-section-heading">
        <div>
          <p className="eyebrow">NUESTRA COMUNIDAD</p>
          <h2>Impacto global</h2>
        </div>
      </div>

      <Resource resource={globales}>
        {globales.data && (
          <>
            <Indicadores totales={globales.data.totales} />

            <Barras
              titulo="Top 3 colectivos con más proyectos"
              datos={globales.data.proyectosPorColectivo}
              campo="nombre"
              limite={3}
            />
          </>
        )}
      </Resource>
    </section>
  );
}

export default function StatisticsPage() {
  const { actor, isOrganization } = useActor();
  const colectivoId =
    isOrganization && actor?.tipo === "colectivo"
      ? actor.id
      : null;

  return (
    <div className="stats-dashboard">
      <PageHeader
        eyebrow="EL IMPACTO DE NUESTRA COMUNIDAD"
        title="Panel de impacto"
      >
        Proyectos y colaboraciones que construimos juntos.
      </PageHeader>

      {colectivoId && (
        <EstadisticasColectivo
          key={colectivoId}
          colectivoId={colectivoId}
        />
      )}

      <EstadisticasGlobales />
    </div>
  );
}

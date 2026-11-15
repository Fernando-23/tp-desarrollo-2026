import React from "react";
import PropTypes from "prop-types";
import "./Pagination.css";

// Primera, última y vecinas de la actual; un salto de una sola página se muestra como número, no como "…".
export function paginasVisibles(actual, total) {
  const paginas = [...new Set([1, actual - 1, actual, actual + 1, total])]
    .filter(numero => numero >= 1 && numero <= total)
    .sort((a, b) => a - b);
  return paginas.flatMap((numero, index) => {
    const salto = index ? numero - paginas[index - 1] : 1;
    if (salto === 2) return [numero - 1, numero];
    return salto > 2 ? ["…", numero] : [numero];
  });
}

export default function Pagination({ pagina, totalPaginas, onChange, label = "Paginación" }) {
  if (totalPaginas <= 1) return null;
  const ir = numero => { if (numero !== pagina) onChange(numero); };
  return (
    <nav className="pagination" aria-label={label}>
      <button type="button" className="pagination-step" onClick={() => ir(pagina - 1)} disabled={pagina <= 1}>
        <span aria-hidden="true">←</span> Anterior
      </button>
      <ol>
        {paginasVisibles(pagina, totalPaginas).map((item, index) => item === "…" ? (
          <li key={`salto-${index}`} className="pagination-gap" aria-hidden="true">…</li>
        ) : (
          <li key={item}>
            <button type="button" aria-label={`Página ${item}`} aria-current={item === pagina ? "page" : undefined} onClick={() => ir(item)}>
              {item}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="pagination-step" onClick={() => ir(pagina + 1)} disabled={pagina >= totalPaginas}>
        Siguiente <span aria-hidden="true">→</span>
      </button>
    </nav>
  );
}

Pagination.propTypes = {
  pagina: PropTypes.number.isRequired,
  totalPaginas: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string,
};

import React from "react";
import { render, screen } from "@testing-library/react";
import ProjectProfileSummary from "./ProjectProfileSummary";

const profile = {
  nombre: "Desarrollo web", cantidadHoras: 10, unidadCompromiso: "HORAS_SEMANALES",
  modalidadesColaboracion: ["GRATUITA", "CON_POSIBILIDAD_CONTRATACION"], cuposDisponibles: null,
  coincidencia: { nivel: "PARCIAL", cantidadRequeridas: 3, cantidadCoincidentes: 1,
    habilidadesFaltantes: [{ codigo: "react", titulo: "React" }, { codigo: "node.js", titulo: "Node.js" }] },
};

test("muestra compromiso, modalidades y cupos sin atribuir una evaluación a un visitante", () => {
  render(<ProjectProfileSummary profile={profile} />);
  expect(screen.getByText("10 horas semanales")).toBeInTheDocument();
  expect(screen.getByText("Gratuita")).toBeInTheDocument();
  expect(screen.getByText("Con posibilidad de contratación")).toBeInTheDocument();
  expect(screen.getByText("Cupos sin límite")).toBeInTheDocument();
  expect(screen.queryByText(/Coincidencia|Sin coincidencia/)).toBeNull();
});

test("distingue una coincidencia parcial con faltantes de un perfil sin coincidencia", () => {
  const view = render(<ProjectProfileSummary profile={profile} personalized />);
  expect(screen.getByText("Coincidencia PARCIAL")).toBeInTheDocument();
  expect(screen.getByText("Te faltan: React, Node.js.")).toBeInTheDocument();
  view.rerender(<ProjectProfileSummary profile={{ ...profile, coincidencia: null, cuposDisponibles: 0 }} personalized />);
  expect(screen.getByText("Sin coincidencia")).toBeInTheDocument();
  expect(screen.getByText("0 cupos disponibles")).toBeInTheDocument();
  expect(screen.queryByText(/Te faltan/)).toBeNull();
});

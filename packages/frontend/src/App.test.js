import React from "react";
import axios from "axios";
import { render, screen } from "@testing-library/react";
import App from "./App";

jest.mock("axios", () => ({
  create: jest.fn().mockReturnThis(),
  request: jest.fn(),
  isCancel: (error) => error.code === "ERR_CANCELED",
}));

test("abre el catálogo público desde la raíz y conserva la navegación", async () => {
  axios.request.mockResolvedValue({ status: 200, data: [] });
  const scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
  try {
    render(<App />);
    expect(
      await screen.findByText("0 proyectos para explorar"),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/proyectos");
    expect(
      screen.getByRole("link", { name: /Explorar proyectos/ }),
    ).toHaveAttribute("href", "/proyectos");
    expect(screen.getByRole("link", { name: /Comunidad/ })).toHaveAttribute(
      "href",
      "/comunidad",
    );
    expect(axios.request).toHaveBeenCalledWith(
      expect.objectContaining({ url: "proyectos", signal: expect.anything() }),
    );
  } finally {
    scroll.mockRestore();
  }
});

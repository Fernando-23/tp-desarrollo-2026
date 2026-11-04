import React from "react";
import { render, screen } from "@testing-library/react";
import App from "./App";

test("abre el catálogo público desde la raíz y conserva la navegación", async () => {
  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: async () => "[]",
  });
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
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/proyectos$/),
      expect.objectContaining({ signal: expect.anything() }),
    );
  } finally {
    global.fetch = originalFetch;
    scroll.mockRestore();
  }
});

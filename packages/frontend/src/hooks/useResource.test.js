import { act, renderHook, waitFor } from "@testing-library/react";
import { useResource } from "./useResource";

test("arranca cargando y expone los datos del loader", async () => {
  const loader = jest.fn(async () => ["proyecto"]);
  const { result } = renderHook(() => useResource(loader));
  expect(result.current).toMatchObject({ data: null, loading: true, error: "" });
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current).toMatchObject({ data: ["proyecto"], error: "" });
  expect(loader).toHaveBeenCalledWith(expect.any(AbortSignal));
});

test("un error deja data en null con su mensaje y reload vuelve a consultar", async () => {
  const loader = jest.fn()
    .mockRejectedValueOnce(new Error("Catálogo no disponible"))
    .mockResolvedValueOnce("recuperado");
  const { result } = renderHook(() => useResource(loader));
  await waitFor(() => expect(result.current.error).toBe("Catálogo no disponible"));
  expect(result.current.data).toBeNull();
  act(() => result.current.reload());
  await waitFor(() => expect(result.current.data).toBe("recuperado"));
  expect(result.current.error).toBe("");
  expect(loader).toHaveBeenCalledTimes(2);
});

test("al cambiar de loader cancela la consulta anterior y descarta su respuesta", async () => {
  let resolverVieja;
  const vieja = jest.fn(() => new Promise(resolve => { resolverVieja = resolve; }));
  const nueva = jest.fn(async () => "vigente");
  const { result, rerender } = renderHook(({ loader }) => useResource(loader), { initialProps: { loader: vieja } });
  await waitFor(() => expect(vieja).toHaveBeenCalled());
  const signalVieja = vieja.mock.calls[0][0];
  rerender({ loader: nueva });
  await waitFor(() => expect(result.current.data).toBe("vigente"));
  expect(signalVieja.aborted).toBe(true);
  await act(async () => resolverVieja("vieja"));
  expect(result.current.data).toBe("vigente");
});

test("al desmontar cancela la consulta en curso", async () => {
  const loader = jest.fn(() => new Promise(() => {}));
  const { unmount } = renderHook(() => useResource(loader));
  await waitFor(() => expect(loader).toHaveBeenCalled());
  unmount();
  expect(loader.mock.calls[0][0].aborted).toBe(true);
});

import { act, renderHook } from "@testing-library/react";
import { useAction } from "./useAction";

test("ejecuta la acción, informa el éxito y devuelve su resultado", async () => {
  const { result } = renderHook(() => useAction());
  expect(result.current).toMatchObject({ pending: false, error: "", success: "" });
  let salida;
  await act(async () => { salida = await result.current.run(async () => "dato", "Proyecto creado."); });
  expect(salida).toEqual({ ok: true, data: "dato" });
  expect(result.current).toMatchObject({ pending: false, error: "", success: "Proyecto creado." });
});

test("usa el mensaje de éxito por defecto", async () => {
  const { result } = renderHook(() => useAction());
  await act(async () => { await result.current.run(async () => null); });
  expect(result.current.success).toBe("Cambios guardados.");
});

test("una falla muestra su mensaje, limpia el éxito anterior y devuelve ok false", async () => {
  const { result } = renderHook(() => useAction());
  await act(async () => { await result.current.run(async () => null); });
  let salida;
  await act(async () => { salida = await result.current.run(async () => { throw new Error("El servidor no respondió."); }); });
  expect(salida).toEqual({ ok: false });
  expect(result.current).toMatchObject({ pending: false, error: "El servidor no respondió.", success: "" });
});

test("marca pending mientras corre e ignora otra ejecución hasta terminar", async () => {
  const { result } = renderHook(() => useAction());
  let terminar;
  const lenta = jest.fn(() => new Promise(resolve => { terminar = resolve; }));
  const otra = jest.fn(async () => "no debería correr");
  let primera;
  act(() => { primera = result.current.run(lenta); });
  expect(result.current.pending).toBe(true);
  let segunda;
  await act(async () => { segunda = await result.current.run(otra); });
  expect(segunda).toBeUndefined();
  expect(otra).not.toHaveBeenCalled();
  await act(async () => { terminar("listo"); await primera; });
  expect(result.current.pending).toBe(false);
  await act(async () => { await result.current.run(otra); });
  expect(otra).toHaveBeenCalledTimes(1);
});

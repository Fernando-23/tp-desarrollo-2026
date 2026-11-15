import { act, renderHook } from "@testing-library/react";
import { useDebouncedValue } from "./useDebounce";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("devuelve el valor inicial de inmediato y el nuevo recién después de la espera", () => {
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), { initialProps: { value: "a" } });
  expect(result.current).toBe("a");
  rerender({ value: "ab" });
  act(() => jest.advanceTimersByTime(299));
  expect(result.current).toBe("a");
  act(() => jest.advanceTimersByTime(1));
  expect(result.current).toBe("ab");
});

test("cada cambio reinicia la espera y solo aplica el último valor", () => {
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value), { initialProps: { value: "r" } });
  rerender({ value: "re" });
  act(() => jest.advanceTimersByTime(300));
  rerender({ value: "rea" });
  act(() => jest.advanceTimersByTime(300));
  expect(result.current).toBe("r");
  act(() => jest.advanceTimersByTime(100));
  expect(result.current).toBe("rea");
});

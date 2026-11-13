import { urlRed } from "./social";

test("genera enlaces sociales seguros para usuarios de GitHub y LinkedIn", () => {
  expect(urlRed({ tipo: "GITHUB", nombreUsuario: "dev" })).toBe("https://github.com/dev");
  expect(urlRed({ tipo: "LINKEDIN", nombreUsuario: "persona" })).toBe("https://www.linkedin.com/in/persona");
});
test("rechaza URLs de terceros e intentos de inyección", () => {
  expect(urlRed({ tipo: "LINKEDIN", nombreUsuario: "https://linkedin.com.evil.test/in/x" })).toBeNull();
  expect(urlRed({ tipo: "FACEBOOK", nombreUsuario: "javascript:alert(1)" })).toBeNull();
  expect(urlRed({ tipo: "X", nombreUsuario: "../admin" })).toBeNull();
});

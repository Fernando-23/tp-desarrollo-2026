import { escaparHtml } from "./plantillaEmailNotificacion.js";

export const ASUNTO_RECUPERACION = "Restablecé tu contraseña de Código a voluntad";

// Violeta de la marca con texto blanco: 7,9:1 de contraste (WCAG AAA).
const VIOLETA = "#5639b4";
const TINTA = "#252139";

export function armarEmailRecuperacion(enlace, vigenciaMinutos) {
    const texto = [
        "Hola,",
        "",
        "Recibimos un pedido para restablecer la contraseña de tu cuenta en Código a voluntad.",
        `Para elegir una nueva, abrí este enlace (vence en ${vigenciaMinutos} minutos y sirve una sola vez):`,
        "",
        enlace,
        "",
        "Si no lo pediste, ignorá este correo.",
    ].join("\n");

    const href = escaparHtml(enlace);
    const html = `
<div style="font-family:'Segoe UI',Arial,sans-serif;color:${TINTA};font-size:15px;line-height:1.6;max-width:520px">
  <p>Hola,</p>
  <p>Recibimos un pedido para restablecer la contraseña de tu cuenta en <strong>Código a voluntad</strong>.</p>
  <p>
    <a href="${href}" style="display:inline-block;background:${VIOLETA};color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:9px">
      Restablecer contraseña
    </a>
  </p>
  <p>El enlace vence en ${vigenciaMinutos} minutos y sirve una sola vez. Si el botón no funciona, copiá esta dirección en tu navegador:</p>
  <p style="word-break:break-all"><a href="${href}" style="color:${VIOLETA}">${href}</a></p>
  <p>Si no lo pediste, ignorá este correo.</p>
</div>`.trim();

    return { asunto: ASUNTO_RECUPERACION, texto, html };
}

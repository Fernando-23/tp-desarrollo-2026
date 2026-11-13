import React, { useState } from "react";
import PropTypes from "prop-types";
import { colectivosService } from "../services/colectivos";
import { REDES_SOCIALES, urlRed } from "../utils/social";
import { useAction } from "../hooks/useResource";
import { Feedback, Field } from "./UI";
import SocialProfiles from "./SocialProfiles";

export default function OrganizationSocialEditor({ organization, onSaved }) {
  const [tipo, setTipo] = useState("LINKEDIN");
  const [url, setUrl] = useState("");
  const action = useAction();
  const redes = organization.redesSociales || [];
  async function save(redesSociales) {
    const result = await action.run(() => colectivosService.actualizar(organization.id, { redesSociales }), "Redes actualizadas.");
    if (result?.ok) onSaved(result.data);
  }
  async function add(event) {
    event.preventDefault();
    const enlace = urlRed({ tipo, url });
    if (!url.startsWith("https://") || !enlace) {
      return;
    }
    const actualizadas = [...redes.filter(red => red.tipo !== tipo), { tipo, url: enlace }];
    await save(actualizadas);
    setUrl("");
  }
  return (
    <section aria-label="Administrar redes sociales">
      <SocialProfiles redesSociales={redes} />
      <div className="panel">
        <h2>Administrar redes sociales</h2>
        <p className="muted">Agregá enlaces públicos de tu colectivo. Podés reemplazar los que ya existen.</p>
        {redes.length > 0 && (
          <ul className="record-list">
            {redes.map(red => <li key={red.tipo}>
              <span>{red.tipo} · {red.url}</span>
              <button type="button" disabled={action.pending} className="text-button danger" onClick={() => save(redes.filter(r => r.tipo !== red.tipo))}>Quitar</button>
            </li>)}
          </ul>
        )}
        <form className="form-stack" onSubmit={add}>
          <div className="form-grid">
            <Field label="Red social" value={tipo} onChange={e => setTipo(e.target.value)}>
              <select>{REDES_SOCIALES.map(nombre => <option key={nombre} value={nombre}>{nombre}</option>)}</select>
            </Field>
            <Field label="Enlace HTTPS" type="url" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.linkedin.com/company/mi-colectivo" />
          </div>
          <Feedback action={action} />
          <button type="submit" className="button secondary" disabled={action.pending || !url.startsWith("https://") || !urlRed({ tipo, url })}>Guardar red social</button>
        </form>
      </div>
    </section>
  );
}
OrganizationSocialEditor.propTypes = { organization: PropTypes.object.isRequired, onSaved: PropTypes.func.isRequired };

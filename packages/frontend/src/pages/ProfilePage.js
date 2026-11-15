import React, { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { colaboradoresService } from "../services/colaboradores";
import { contactosService } from "../services/contactos";
import { habilidadesService } from "../services/habilidades";
import { colectivosService } from "../services/colectivos";
import { useActor } from "../hooks/useActor";
import { useResource } from "../hooks/useResource";
import { useAction } from "../hooks/useAction";
import OrganizationProfile from "../components/OrganizationProfile";
import OrganizationSocialEditor from "../components/OrganizationSocialEditor";
import { Link } from "react-router-dom";
import { PLATAFORMAS, urlRed } from "../utils/social";
import { ActorRequired, Check, Feedback, Field, Notice, PageHeader, Resource, Skills, personName } from "../components/UI";
import SkillSelector from "../components/SkillSelector";

const parsePronouns = text =>
  text
    .split(",")
    .map(p => p.trim())
    .filter(Boolean);
const sameSkills = (left, right) => JSON.stringify([...new Set(left)].sort()) === JSON.stringify([...new Set(right)].sort());
const personValues = person => ({
  nombreFantasia: person?.nombreFantasia || "",
  nombre: person?.nombre || "",
  apellido: person?.apellido || "",
  presentacion: person?.presentacion || "",
  pronombres: person?.pronombres?.join(", ") || "",
  aceptaMensajeriaInterna: person?.aceptaMensajeriaInterna || false,
  habilidades: person?.habilidades?.map(h => h.codigo) || [],
});

// Solo los campos que el usuario realmente cambió respecto del perfil guardado.
function personChanges(form, person) {
  const next = {
    nombreFantasia: form.nombreFantasia,
    nombre: form.nombre,
    apellido: form.apellido,
    presentacion: form.presentacion,
    pronombres: parsePronouns(form.pronombres),
    aceptaMensajeriaInterna: form.aceptaMensajeriaInterna,
    habilidades: form.habilidades,
  };
  const current = {
    nombreFantasia: person.nombreFantasia || "",
    nombre: person.nombre || "",
    apellido: person.apellido || "",
    presentacion: person.presentacion || "",
    pronombres: person.pronombres || [],
    aceptaMensajeriaInterna: !!person.aceptaMensajeriaInterna,
    habilidades: person.habilidades.map(h => h.codigo),
  };
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => key === "habilidades" ? !sameSkills(value, current[key]) : JSON.stringify(value) !== JSON.stringify(current[key])));
}

// Email y contraseña de la cuenta nueva; van dentro del formulario de alta.
function AccessFields({ value, onChange }) {
  return (
    <>
      <h3>Tus datos para ingresar</h3>
      <div className="form-grid registration-access-fields">
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={value.email}
          onChange={onChange("email")}
        />
        <Field
          label="Contraseña"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          hint="Al menos 8 caracteres."
          value={value.password}
          onChange={onChange("password")}
        />
      </div>
    </>
  );
}
AccessFields.propTypes = {
  value: PropTypes.shape({
    email: PropTypes.string,
    password: PropTypes.string,
  }).isRequired,
  onChange: PropTypes.func.isRequired,
};

// Sin `person` es el alta: arma el body y lo entrega a onCreate.
function PersonForm({ person, onSaved, onCreate, mutate, children }) {
  const [form, setForm] = useState({
    ...personValues(person),
    email: "",
  });
  const catalog = useResource(useCallback(signal => habilidadesService.listar(signal), []));
  const action = useAction();
  const update = key => e => setForm({ ...form, [key]: e.target.value });
  const changes = person ? personChanges(form, person) : null;
  const noChanges = !!person && !Object.keys(changes).length;
  const skillsUnavailable = catalog.loading || !!catalog.error;
  async function submit(e) {
    e.preventDefault();
    if (person) {
      if (!Object.keys(changes).length) return;
      if (changes.habilidades && skillsUnavailable) return;
      const submitted = form;
      const result = await action.run(() => mutate(() => colaboradoresService.actualizar(person.id, changes)), "Tu perfil se actualizó.");
      if (result?.ok) {
        const confirmed = personValues(result.data);
        setForm(current => ({ ...current, ...Object.fromEntries(Object.keys(changes)
          .filter(key => key === "habilidades" ? sameSkills(current[key], submitted[key]) : current[key] === submitted[key]).map(key => [key, confirmed[key]])) }));
        onSaved(result.data, Object.keys(changes));
      }
      return;
    }
    const { habilidades, email, pronombres, ...data } = form;
    const body = {
      ...data,
      pronombres: parsePronouns(pronombres),
      habilidades,
      mediosDeContacto: email ? [{ tipo: "EMAIL", valor: email.trim() }] : [],
    };
    await action.run(
      () =>
        onCreate(
          Object.fromEntries(
            Object.entries(body).filter(
              ([, value]) => typeof value !== "string" || value.trim(),
            ),
          ),
        ),
      "Tu perfil está listo.",
    );
  }
  return (
    <form className="form-stack" onSubmit={submit}>
      <div className="form-grid">
        <Field label="Nombre de perfil" hint="Podés usar un nombre de fantasía o tu nombre y apellido." value={form.nombreFantasia} onChange={update("nombreFantasia")} required={!form.nombre || !form.apellido} />
        <Field label="Pronombres" hint="Separalos con comas. Opcional." value={form.pronombres} onChange={update("pronombres")} />
        <Field label="Nombre" value={form.nombre} onChange={update("nombre")} required={!form.nombreFantasia} autoComplete="given-name" />
        <Field label="Apellido" value={form.apellido} onChange={update("apellido")} required={!form.nombreFantasia} autoComplete="family-name" />
      </div>
      <Field label="Presentación" value={form.presentacion} onChange={update("presentacion")}>
        <textarea rows={4} placeholder="Contanos qué te entusiasma crear y cómo te gustaría colaborar." />
      </Field>
      {person && skillsUnavailable && <Skills skills={person.habilidades} />}
      <Resource resource={catalog}>
        <SkillSelector label="¿Qué habilidades querés aportar?" skills={catalog.data || []} value={form.habilidades} onChange={habilidades => setForm({ ...form, habilidades })} />
        {!person && <Field label="Email de contacto (opcional)" type="email" value={form.email} onChange={update("email")} hint="Podrás agregar otros medios de contacto desde tu perfil." />}
      </Resource>
      <Check
        label="Acepto recibir mensajes internos de colectivos con perfiles compatibles."
        checked={form.aceptaMensajeriaInterna}
        onChange={(e) =>
          setForm({ ...form, aceptaMensajeriaInterna: e.target.checked })
        }
      />
      {children}
      <Feedback action={action} />
      <div>
        <button className="button" disabled={action.pending || (person ? noChanges || (!!changes.habilidades && skillsUnavailable) : skillsUnavailable)} style={noChanges && !action.pending ? { cursor: "not-allowed" } : undefined} title={noChanges && !action.pending ? "No hay cambios para guardar." : undefined}>
          {action.pending ? "Guardando…" : person ? "Guardar mi perfil" : "Crear perfil de colaboradora"} <span aria-hidden="true">↗</span>
        </button>
      </div>
    </form>
  );
}
PersonForm.propTypes = {
  person: PropTypes.object,
  onSaved: PropTypes.func,
  onCreate: PropTypes.func,
  mutate: PropTypes.func,
  children: PropTypes.node,
};

function OrganizationForm({ onCreate, children }) {
  const [form, setForm] = useState({
    nombre: "",
    descripcion: "",
    tipo: "ong",
    pais: "",
    provincia: "",
    ciudad: "",
  });
  const action = useAction();
  const update = key => e => setForm({ ...form, [key]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(
      Object.entries(form).filter(([, value]) => value.trim()),
    );
    await action.run(() => onCreate(body), "");
  }
  return (
    <form className="form-stack" onSubmit={submit}>
      <Field label="Nombre del colectivo" required minLength={3} value={form.nombre} onChange={update("nombre")} />
      <Field label="¿Qué causa los mueve?" required minLength={10} value={form.descripcion} onChange={update("descripcion")}>
        <textarea rows={4} />
      </Field>
      <Field label="Tipo de colectivo" required value={form.tipo} onChange={update("tipo")} hint="Elegí la opción que mejor describa a tu colectivo.">
        <select>
          <option value="ong">ONG</option>
          <option value="fundacion">Fundación</option>
          <option value="asociacion_barrial">Asociación barrial</option>
          <option value="asamblea">Asamblea</option>
        </select>
      </Field>
      <div className="form-grid">
        <Field label="País (opcional)" value={form.pais} onChange={update("pais")} minLength={3} placeholder="Argentina" />
        <Field label="Provincia (opcional)" value={form.provincia} onChange={update("provincia")} minLength={3} placeholder="Buenos Aires" />
        <Field label="Ciudad (opcional)" value={form.ciudad} onChange={update("ciudad")} minLength={3} />
      </div>
      <p className="muted">
        País y provincia deben existir en el catálogo de ubicaciones.
      </p>
      {children}
      <Feedback action={action} />
      <div>
        <button className="button" disabled={action.pending}>
          {action.pending ? "Creando…" : "Registrar colectivo"} ↗
        </button>
      </div>
    </form>
  );
}
OrganizationForm.propTypes = {
  onCreate: PropTypes.func.isRequired,
  children: PropTypes.node,
};

// El registro crea el actor y su usuario en una sola request (POST /auth/registro).
// Con la sesión iniciada, la ruta (solo para visitantes) lleva a /mi-perfil.
export function RegistrationPage() {
  const [tipo, setTipo] = useState("colaboradora");
  const [acceso, setAcceso] = useState({ email: "", password: "" });
  const { registrar } = useActor();
  const updateAcceso = (key) => (e) =>
    setAcceso({ ...acceso, [key]: e.target.value });
  const credenciales = {
    email: acceso.email.trim(),
    password: acceso.password,
  };
  const accessFields = <AccessFields value={acceso} onChange={updateAcceso} />;
  return (
    <>
      <PageHeader title="Las buenas ideas crecen en comunidad.">Elegí cómo querés ser parte.</PageHeader>
      <div className="choice-row">
        <button className={`choice ${tipo === "colaboradora" ? "selected" : ""}`} aria-pressed={tipo === "colaboradora"} onClick={() => setTipo("colaboradora")}>
          <span aria-hidden="true">⌘</span>
          <strong>Quiero colaborar</strong>
          <small>Aportá tu tiempo y tus habilidades.</small>
        </button>
        <button className={`choice ${tipo === "colectivo" ? "selected" : ""}`} aria-pressed={tipo === "colectivo"} onClick={() => setTipo("colectivo")}>
          <span aria-hidden="true">✳</span>
          <strong>Somos un colectivo</strong>
          <small>Fundaciones, ONG, asambleas y comunidades.</small>
        </button>
      </div>
      <section className="panel">
        <h2>
          {tipo === "colectivo" ? "Presentá tu colectivo" : "Creá tu perfil"}
        </h2>
        {tipo === "colectivo" ? (
          <OrganizationForm
            onCreate={(colectivo) =>
              registrar({ ...credenciales, rol: "COLECTIVO", colectivo })
            }
          >
            {accessFields}
          </OrganizationForm>
        ) : (
          <PersonForm
            onCreate={(persona) =>
              registrar({ ...credenciales, rol: "COLABORADORA", persona })
            }
          >
            {accessFields}
          </PersonForm>
        )}
      </section>
    </>
  );
}

function ContactsEditor({ actor, mutate }) {
  const contacts = useResource(useCallback(signal => contactosService.listar(actor.id, signal), [actor.id]));
  // Copia local de la lista: se actualiza con cada cambio sin volver a pedir todo al servidor.
  const [items, setItems] = useState(null);
  useEffect(() => setItems(contacts.data ?? null), [contacts.data]);
  const list = items ?? contacts.data;
  const [form, setForm] = useState({ tipo: "EMAIL", valor: "" });
  const [editing, setEditing] = useState(null);
  const draft = useRef({ form, editing });
  draft.current = { form, editing };
  const action = useAction();
  const resetForm = () => {
    setForm({ tipo: "EMAIL", valor: "" });
    setEditing(null);
  };
  async function save(e) {
    e.preventDefault();
    if (contacts.loading || contacts.error) return;
    const submitted = form;
    const original = editing ? list?.find(c => c.id === editing) : null;
    // Al editar se envía solo lo que cambió.
    const body = original ? Object.fromEntries(Object.entries(form).filter(([key, value]) => value !== original[key])) : form;
    if (original && !Object.keys(body).length) return resetForm();
    const result = await action.run(() => mutate(() => contactosService.guardar(actor.id, body, editing)));
    if (!result?.ok) return;
    const saved = result.data;
    setItems(current => editing
      ? (current ?? list).map(c => c.id === editing ? saved : c)
      : [...(current ?? list), saved]);
    if (draft.current.editing === editing && JSON.stringify(draft.current.form) === JSON.stringify(submitted)) resetForm();
  }
  async function remove(contact) {
    if (!window.confirm("¿Eliminar este medio de contacto? Dejará de estar disponible para futuras comunicaciones.")) return;
    const result = await action.run(() => mutate(() => contactosService.eliminar(actor.id, contact.id)), "Medio de contacto eliminado.");
    if (result?.ok) {
      if (draft.current.editing === contact.id) resetForm();
      setItems(current => (current ?? list).filter(c => c.id !== contact.id));
    }
  }
  return (
    <section className="panel">
      <h2>Datos de contacto</h2>
      <p>Administrá cómo pueden contactarte los colectivos con una postulación aceptada.</p>
      <Resource resource={contacts}>
        <ul className="record-list">
          {list?.map(contact => (
            <li key={contact.id}>
              <div>
                <strong>{contact.tipo}</strong>
                <p>{contact.valor}</p>
              </div>
              <div className="actions">
                <button
                  className="text-button"
                  disabled={action.pending}
                  onClick={() => {
                    setEditing(contact.id);
                    setForm({ tipo: contact.tipo, valor: contact.valor });
                  }}
                >
                  Editar
                </button>
                <button className="text-button danger" disabled={action.pending} onClick={() => remove(contact)}>
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
        {list?.length === 0 && <p className="muted">Todavía no agregaste medios de contacto.</p>}
      </Resource>
      <form onSubmit={save} className="form-stack">
        <h3>{editing ? "Editar contacto" : "Agregar contacto"}</h3>
        <div className="form-grid">
          <Field label="Medio" value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
            <select>
              <option>EMAIL</option>
              <option>SMS</option>
              <option>WHATSAPP</option>
            </select>
          </Field>
          <Field label={form.tipo === "EMAIL" ? "Dirección de email" : "Teléfono internacional"} required type={form.tipo === "EMAIL" ? "email" : "tel"} placeholder={form.tipo === "EMAIL" ? "nombre@ejemplo.org" : "+5491112345678"} pattern={form.tipo === "EMAIL" ? undefined : "\\+[1-9][0-9]{7,14}"} value={form.valor} onChange={e => setForm({ ...form, valor: e.target.value })} />
        </div>
        <Feedback action={action} />
        <div className="actions">
          <button className="button secondary" disabled={action.pending || contacts.loading || !!contacts.error}>
            {action.pending ? "Guardando…" : editing ? "Guardar contacto" : "Agregar contacto"}
          </button>
          {editing && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setEditing(null);
                setForm({ tipo: "EMAIL", valor: "" });
              }}
            >
              Cancelar edición
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
ContactsEditor.propTypes = { actor: PropTypes.object.isRequired, mutate: PropTypes.func.isRequired };

function AccountsEditor({ person, onSaved, mutate }) {
  const [form, setForm] = useState({ tipo: "GITHUB", nombreUsuario: "" });
  const action = useAction();
  async function add(e) {
    e.preventDefault();
    const submitted = form;
    const result = await action.run(() => mutate(() => colaboradoresService.cuentas(person.id, form)));
    if (result?.ok) {
      setForm(current => current.tipo === submitted.tipo && current.nombreUsuario === submitted.nombreUsuario ? { ...current, nombreUsuario: "" } : current);
      onSaved(result.data, ["cuentas"]);
    }
  }
  async function remove(cuenta) {
    if (!window.confirm("¿Eliminar esta cuenta de tu perfil?")) return;
    const result = await action.run(() => mutate(() => colaboradoresService.quitarCuenta(person.id, cuenta)));
    if (result?.ok) onSaved(result.data, ["cuentas"]);
  }
  return (
    <section className="panel">
      <h2>Redes sociales y cuentas de desarrollo</h2>
      <ul className="record-list">
        {person.cuentas.map(c => (
          <li key={`${c.tipo}:${c.nombreUsuario}`}>
            <span>
              {urlRed(c) ? <a href={urlRed(c)} target="_blank" rel="noopener noreferrer">{c.tipo} · {c.nombreUsuario}<span aria-hidden="true"> ↗</span></a> : `${c.tipo} · ${c.nombreUsuario}`}
            </span>
            <button className="text-button danger" disabled={action.pending} onClick={() => remove(c)}>
              Quitar cuenta
            </button>
          </li>
        ))}
      </ul>
      <form className="form-stack" onSubmit={add}>
        <div className="form-grid">
          <Field label="Plataforma" value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
            <select>
              {PLATAFORMAS.map(tipo => <option key={tipo} value={tipo}>{tipo}</option>)}
            </select>
          </Field>
          <Field label="Nombre de usuario" required value={form.nombreUsuario} onChange={e => setForm({ ...form, nombreUsuario: e.target.value })} />
        </div>
        <Feedback action={action} />
        <div>
          <button className="button secondary" disabled={action.pending}>
            Agregar cuenta
          </button>
        </div>
      </form>
    </section>
  );
}
AccountsEditor.propTypes = {
  person: PropTypes.object.isRequired,
  onSaved: PropTypes.func.isRequired,
  mutate: PropTypes.func.isRequired,
};

function ActorProfile({ actor }) {
  const { selectActor } = useActor();
  const actorId = actor?.id;
  const actorTipo = actor?.tipo;
  const account = useRef({ actor, selectActor });
  account.current = { actor, selectActor };
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  // Perfil, contactos y cuentas comparten el documento de persona en el backend.
  const mutations = useRef(Promise.resolve());
  const mutate = operation => {
    const result = mutations.current.then(() => {
      if (!mounted.current) throw new DOMException("El perfil ya no está activo.", "AbortError");
      return operation();
    });
    mutations.current = result.catch(() => {});
    return result;
  };
  const [organizationUpdated, setOrganizationUpdated] = useState(false);
  const profile = useResource(useCallback(signal => (!actorId ? null : actorTipo === "colectivo" ? colectivosService.obtener(actorId, signal) : colaboradoresService.obtener(actorId, signal)), [actorId, actorTipo]));
  // Perfil de persona actualizado en el front tras guardar, para no volver a pedirlo ni remontar la página.
  const [localPerson, setLocalPerson] = useState(null);
  const person = localPerson ?? profile.data;
  useEffect(() => {
    const { actor: currentActor, selectActor: updateActor } = account.current;
    const data = currentActor.tipo === "colectivo" ? profile.data : person;
    const nombre = data && (currentActor.tipo === "colectivo" ? data.nombre : personName(data));
    if (data?.id === currentActor.id && nombre !== currentActor.nombre) {
      updateActor({ ...currentActor, nombre });
    }
  }, [profile.data, person]);
  const saved = (data, fields) => {
    if (!mounted.current) return;
    if (actor.tipo === "colectivo") {
      setOrganizationUpdated(true);
      selectActor({ ...actor, nombre: personName(data) });
      profile.reload();
      return;
    }
    setLocalPerson(current => ({ ...(current ?? profile.data), ...Object.fromEntries(fields.map(key => [key, data[key]])) }));
  };
  return (
    <>
      <PageHeader title={actor.tipo === "colectivo" ? "Mi colectivo" : "Mi perfil"}>{actor.tipo === "colectivo" ? "Presentá tu colectivo y mantené sus datos actualizados." : "Este es tu punto de encuentro con la comunidad."}</PageHeader>
      {actor.tipo === "colectivo" && organizationUpdated && <Notice kind="success">Los datos de tu colectivo se actualizaron.</Notice>}
      <Resource resource={profile}>
        {profile.data &&
          (actor.tipo === "colectivo" ? (
            <>
              <OrganizationProfile organization={profile.data} onSaved={saved} onEdit={() => setOrganizationUpdated(false)} />
              <OrganizationSocialEditor organization={profile.data} onSaved={saved} />
              <section className="panel"><h2>LinkedIn para mis proyectos</h2><p>Conectá tu cuenta personal de LinkedIn para publicar proyectos de tu colectivo.</p><Link className="button secondary" to="/linkedin">Administrar LinkedIn ↗</Link></section>
            </>
          ) : (
            <>
              <section className="panel">
                <h2>Sobre vos</h2>
                <PersonForm person={person} onSaved={saved} mutate={mutate} />
              </section>
              <ContactsEditor actor={actor} mutate={mutate} />
              <AccountsEditor person={person} onSaved={saved} mutate={mutate} />
              <section className="panel"><h2>Mis logros en LinkedIn</h2><p>Conectá tu cuenta y compartí participaciones aceptadas.</p><Link className="button secondary" to="/linkedin">Administrar LinkedIn ↗</Link></section>
            </>
          ))}
      </Resource>
    </>
  );
}
ActorProfile.propTypes = { actor: PropTypes.object.isRequired };

export default function ProfilePage() {
  const { actor } = useActor();
  return actor ? <ActorProfile key={`${actor.tipo}:${actor.id}`} actor={actor} /> : <ActorRequired />;
}

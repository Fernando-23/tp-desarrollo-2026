import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { colaboradoresService } from "../services/colaboradores";
import { proyectosService } from "../services/proyectos";
import { useActor } from "../hooks/useActor";
import { useResource } from "../hooks/useResource";
import { useDebouncedValue } from "../hooks/useDebounce";
import CollaboratorCard from "../components/CollaboratorCard";
import InvitationDialog from "../components/InvitationDialog";
import { Empty, Field, Notice, PageHeader, Resource, isSearchOpen, personName } from "../components/UI";

export default function CommunityPage() {
  const { actor, isOrganization, canManageProject } = useActor();
  const colectivoId = isOrganization ? actor?.id : null;
  const [params, setParams] = useSearchParams();
  const projectId = isOrganization ? params.get("proyecto") || "" : "";
  const profileId = isOrganization ? params.get("perfil") || "" : "";
  const [invitation, setInvitation] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [lastBatch, setLastBatch] = useState(null);
  const [uncertainIds, setUncertainIds] = useState([]);
  const resultButton = useRef(null);
  const restoreResultFocus = useCallback(() => resultButton.current?.focus(), []);
  const invitationScope = `${colectivoId}:${projectId}:${profileId}`;
  useEffect(() => { setInvitation(null); setSelectedIds([]); setLastBatch(null); setUncertainIds([]); }, [invitationScope]);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 400);
  const [skill, setSkill] = useState("");
  const [knownSkills, setKnownSkills] = useState([]);
  const projects = useResource(useCallback(signal => (colectivoId ? proyectosService.listarPorColectivo(colectivoId, signal) : []), [colectivoId]));
  const ownProjects = projects.data?.filter(canManageProject) || [];
  const project = ownProjects.find(p => p.id === projectId);
  const profile = project?.perfiles.find(p => p.id === profileId);
  const hasSelection = !!(projectId || profileId);
  const selectionPending = hasSelection && projects.loading;
  const selectionError = hasSelection && !projects.loading ? projects.error || (!project ? "El proyecto seleccionado no está disponible entre los proyectos de tu colectivo." : profileId && !profile ? "El perfil seleccionado no pertenece a este proyecto." : "") : "";
  const canLoadPeople = !selectionPending && !selectionError;
  const compatibleMode = !!(projectId && profileId);
  const serverQuery = compatibleMode ? "" : debouncedQuery;
  const serverSkill = compatibleMode ? "" : skill;
  const people = useResource(
    useCallback(
      signal => {
        if (!canLoadPeople) return [];
        if (compatibleMode) return proyectosService.personasCompatibles(projectId, profileId, signal);
        return colaboradoresService.buscar({ texto: serverQuery, habilidad: serverSkill }, signal);
      },
      [projectId, profileId, canLoadPeople, compatibleMode, serverQuery, serverSkill],
    ),
  );
  useEffect(() => {
    if (!people.data) return;
    const eligibleIds = new Set(people.data.filter(p => p.aceptaMensajeriaInterna).map(p => p.id));
    setSelectedIds(previous => previous.filter(id => eligibleIds.has(id)));
  }, [people.data]);
  const listing = {
    ...people,
    loading: selectionPending || people.loading,
    error: selectionError || people.error,
    reload: selectionError ? projects.reload : people.reload,
  };

  // Fuera del modo compatibles el servidor filtra por habilidad, así que acumulamos
  // las habilidades ya vistas para que el select no se achique al elegir una.
  useEffect(() => {
    if (compatibleMode || !people.data) return;
    setKnownSkills(prev => {
      const map = new Map(prev.map(h => [h.codigo, h]));
      people.data.forEach(p => p.habilidades.forEach(h => map.set(h.codigo, h)));
      return map.size === prev.length ? prev : [...map.values()];
    });
  }, [people.data, compatibleMode]);

  const skills = compatibleMode ? [...new Map((people.data || []).flatMap(p => p.habilidades).map(h => [h.codigo, h])).values()] : knownSkills;
  const filtered = (people.data || []).filter(p => (!compatibleMode || `${personName(p)} ${[p.nombre, p.apellido].filter(Boolean).join(" ")} ${p.presentacion || ""}`.toLowerCase().includes(query.trim().toLowerCase())) && (!skill || p.habilidades.some(h => h.codigo === skill)));
  const selectedPeople = (people.data || []).filter(p => selectedIds.includes(p.id) && p.aceptaMensajeriaInterna);
  const canSendToProfile = !!project && isSearchOpen(project) && profile?.busquedaAbierta !== false;
  const batchResults = lastBatch?.scope === invitationScope ? lastBatch : null;
  const unconfirmedIds = new Set(uncertainIds);
  const detailParams = new URLSearchParams();
  if (projectId) detailParams.set("proyecto", projectId);
  if (profileId) detailParams.set("perfil", profileId);
  const detailSearch = detailParams.toString();
  return (
    <>
      <PageHeader title="Personas que hacen la diferencia.">Encontrá habilidades, compartí ideas y construí nuevas conexiones.</PageHeader>
      <div className="panel filters">
        <Field label="Buscar en la comunidad" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nombre o presentación…" />
        <Field label="Habilidad" value={skill} onChange={e => setSkill(e.target.value)}>
          <select>
            <option value="">Todas las habilidades</option>
            {skills.map(h => (
              <option key={h.codigo} value={h.codigo}>
                {h.titulo}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {isOrganization && (
        <details className="panel" open={!!projectId}>
          <summary>Buscar personas compatibles con un perfil</summary>
          <Resource resource={projects}>
            {!projects.loading && !projects.error && !ownProjects.length && <Notice>Tu colectivo todavía no tiene proyectos para buscar personas compatibles.</Notice>}
            {project && !project.perfiles.length && <Notice>Este proyecto todavía no tiene perfiles definidos.</Notice>}
            <div className="form-grid">
              <Field
                label="Proyecto"
                value={projectId}
                onChange={e => {
                  setParams(e.target.value ? { proyecto: e.target.value } : {});
                  setSkill("");
                }}
              >
                <select>
                  <option value="">Elegir proyecto</option>
                  {ownProjects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.titulo}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Perfil necesario"
                value={profileId}
                disabled={!project}
                onChange={e => {
                  setParams({
                    proyecto: projectId,
                    ...(e.target.value ? { perfil: e.target.value } : {}),
                  });
                  setSkill("");
                }}
              >
                <select>
                  <option value="">Elegir perfil</option>
                  {project?.perfiles.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Resource>
        </details>
      )}
      <Resource resource={listing}>
        {compatibleMode && profile && <div className="panel">
          <h2>Colaboradoras para {profile.nombre}</h2>
          <p>{project.titulo}</p>
        </div>}
        {compatibleMode && colectivoId && <section className="panel invitation-selection" aria-label="Selección de destinatarias">
          <p aria-live="polite"><strong>{selectedPeople.length} {selectedPeople.length === 1 ? "colaboradora seleccionada" : "colaboradoras seleccionadas"}</strong></p>
          {selectedPeople.length > 0 && <p>{selectedPeople.map(personName).join(" · ")}</p>}
          {selectedPeople.some(p => !filtered.some(visible => visible.id === p.id)) && <p className="muted">La selección incluye personas ocultas por los filtros actuales.</p>}
          <div className="actions">
            <button className="button" type="button" disabled={!selectedPeople.length || !canSendToProfile} onClick={event => setInvitation({
              people: selectedPeople, scope: invitationScope, trigger: event.currentTarget,
              content: batchResults?.results.some(r => r.estado !== "ENVIADA") ? batchResults.content : "",
            })}>Enviar a las seleccionadas</button>
            <button className="button secondary" type="button" disabled={!selectedPeople.length} onClick={() => setSelectedIds([])}>Limpiar selección</button>
          </div>
        </section>}
        {batchResults && <Notice>
          Último envío: {batchResults.results.filter(r => r.estado === "ENVIADA").length} de {batchResults.results.length} invitaciones confirmadas.
          {unconfirmedIds.size > 0 && " Hay envíos sin confirmar; revisá Mensajes enviados antes de repetirlos."}
          <button ref={resultButton} className="text-button" type="button" onClick={event => setInvitation({ ...batchResults, trigger: event.currentTarget })}>Ver resultado del envío</button>
        </Notice>}
        <p className="result-count" aria-live="polite">
          {filtered.length} personas {projectId && profileId ? "compatibles con el perfil" : "en la comunidad"}
        </p>
        {filtered.length ? (
          <div className="people-grid">
            {filtered.map(person => (
              <CollaboratorCard key={person.id} person={person} detailSearch={detailSearch} compatible={compatibleMode}
                canMessage={!!colectivoId} searchOpen={!compatibleMode || (!!project && isSearchOpen(project) && profile?.busquedaAbierta !== false)}
                selectable={compatibleMode && !!colectivoId} selected={selectedIds.includes(person.id)}
                onSelect={() => setSelectedIds(previous => previous.includes(person.id) ? previous.filter(id => id !== person.id) : [...previous, person.id])}
                onMessage={event => setInvitation({ person, scope: invitationScope, trigger: event.currentTarget })} />
            ))}
          </div>
        ) : (
          <Empty title={query.trim() || skill || compatibleMode || people.data?.length ? "No encontramos coincidencias" : "Todavía no hay personas en la comunidad"}>{query.trim() || skill || compatibleMode ? "Probá con otra búsqueda o con un perfil diferente." : "Los perfiles aparecerán cuando haya personas registradas."}</Empty>
        )}
      </Resource>
      {invitation?.scope === invitationScope && colectivoId && <InvitationDialog
        key={`${invitationScope}:${invitation.people?.map(p => p.id).join(",") || invitation.person.id}:${invitation.results ? "resultado" : "nuevo"}`}
        person={invitation.person} people={invitation.people} colectivoId={colectivoId}
        projectId={projectId} profileId={profileId} returnFocusTo={invitation.trigger} onRestoreFocus={restoreResultFocus} onClose={() => setInvitation(null)}
        initialResults={invitation.results} initialContent={invitation.content}
        warning={(invitation.people || [invitation.person]).some(p => unconfirmedIds.has(p.id))}
        onResults={batch => {
          setLastBatch({ ...batch, scope: invitationScope });
          const confirmed = new Set(batch.results.filter(r => r.estado === "ENVIADA").map(r => r.personaId));
          setSelectedIds(previous => previous.filter(id => !confirmed.has(id)));
          setUncertainIds(previous => [...new Set([
            ...previous.filter(id => !confirmed.has(id)), ...batch.results.filter(r => r.estado === "SIN_CONFIRMAR").map(r => r.personaId),
          ])]);
        }} />}
    </>
  );
}

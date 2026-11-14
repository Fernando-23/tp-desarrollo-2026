import React, { useCallback } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import MessageComposer from "../components/MessageComposer";
import SocialProfiles from "../components/SocialProfiles";
import { colaboradoresService } from "../services/colaboradores";
import { postulacionesService } from "../services/postulaciones";
import { useActor } from "../hooks/useActor";
import { useResource } from "../hooks/useResource";
import {
  PageHeader,
  Resource,
  Skills,
  Notice,
  personName,
} from "../components/UI";

export default function PersonDetailPage() {
  const { id } = useParams();
  const { actor } = useActor();
  const colectivoId = actor?.tipo === "colectivo" ? actor.id : null;
  const [params] = useSearchParams();
  const projectId = colectivoId ? params.get("proyecto") || "" : "";
  const profileId = colectivoId ? params.get("perfil") || "" : "";
  const backParams = new URLSearchParams();
  if (projectId) backParams.set("proyecto", projectId);
  if (profileId) backParams.set("perfil", profileId);
  const backSearch = backParams.toString();
  const person = useResource(
    useCallback((signal) => colaboradoresService.obtener(id, signal), [id]),
  );
  // Other people's contacts are only consumed from the acceptance-scoped DTO.
  const permission = useResource(
    useCallback(
      (signal) =>
        colectivoId && id
          ? postulacionesService.listarPorColectivo(colectivoId, signal)
          : [],
      [colectivoId, id],
    ),
  );
  const accepted = permission.data?.find(
    (p) =>
      p.estado === "ACEPTADA" &&
      p.personaId === id &&
      p.personaColaboradora?.id === id,
  );
  return (
    <>
      <Link
        className="back-link"
        to={`/comunidad${backSearch ? `?${backSearch}` : ""}`}
      >
        ← Volver a la comunidad
      </Link>
      <Resource resource={person}>
        {person.data && (
          <>
            <PageHeader title={personName(person.data)}>
              {person.data.presentacion}
            </PageHeader>
            <section className="panel">
              <h2>Habilidades para compartir</h2>
              <Skills skills={person.data.habilidades} />
              <p>{person.data.pronombres?.join(" / ")}</p>
              <p>
                {person.data.aceptaMensajeriaInterna
                  ? "Acepta mensajes de colectivos con perfiles compatibles."
                  : "No tiene habilitada la mensajería interna."}
              </p>
            </section>
            <SocialProfiles cuentas={person.data.cuentas} />
            {colectivoId && person.data.aceptaMensajeriaInterna && (
              <div className="person-invitation">
                <MessageComposer
                  key={`${colectivoId}:${id}`}
                  colectivoId={colectivoId}
                  person={person.data}
                  initialProjectId={projectId}
                  initialProfileId={profileId}
                />
              </div>
            )}
            <section className="panel">
              <h2>Datos de contacto</h2>
              {actor?.tipo === "colaboradora" && actor.id === id ? (
                <Link className="button secondary" to="/mi-perfil">
                  Administrar mis contactos
                </Link>
              ) : (
                <Resource resource={permission}>
                  {accepted ? (
                    <>
                      <Notice kind="success">
                        Acceso habilitado por una postulación aceptada en tu
                        colectivo.
                      </Notice>
                      <ul className="record-list">
                        {accepted.personaColaboradora.mediosDeContacto.map(
                          (m) => (
                            <li key={m.id}>
                              <strong>{m.tipo}</strong>
                              <span>{m.valor}</span>
                            </li>
                          ),
                        )}
                      </ul>
                      {!accepted.personaColaboradora.mediosDeContacto
                        .length && (
                        <p>Esta persona no agregó medios de contacto.</p>
                      )}
                    </>
                  ) : (
                    <Notice>
                      No tenés acceso a los contactos de este perfil. Solo se
                      comparten con un colectivo que tenga una postulación
                      aceptada vigente.
                    </Notice>
                  )}
                </Resource>
              )}
            </section>
          </>
        )}
      </Resource>
    </>
  );
}

"use client";
import {useNow} from '@/lib/use-now';
import {request,navigate} from "@/lib/transport";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Event } from "@/lib/types";
import { EventCard } from "./event-card";
import { Attendance } from "./attendance";
import {CalendarDownload} from "./calendar-download";
import { upcoming } from "@/lib/dates";
export function Agenda({ events }: { events: Event[] }) {
  const now=useNow();
  const [ids, setIds] = useState<string[] | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active=true;
    setError('');
    request("/api/attendance", { cache: "no-store" })
      .then(async (r) => {
        const data=await r.json();
        if (!r.ok) throw Error(data.error || 'Não foi possível carregar sua agenda. Tente novamente.');
        return data;
      })
      .then((d) => {if(active)setIds(d.ids)})
      .catch((e) => {if(active)setError(e instanceof Error && e.message ? e.message : 'Não foi possível carregar sua agenda. Tente novamente.')});
    return ()=>{active=false};
  }, [attempt]);
  const selected = events.filter((e) => ids?.includes(e.id));
  return (
    <>
      <div className="agenda-banner"><div><h2>Combine os planos com os amigos</h2><p>Escolha quais eventos compartilhar, sem mostrar o restante da sua agenda.</p></div><Link className="button secondary" href="/programacao">Compartilhar programação ↗</Link></div>
      <p role="status">{error || (!ids ? "Carregando seus planos…" : "")}</p>
      {error && <button className="button secondary" onClick={()=>setAttempt(n=>n+1)}>Tentar novamente</button>}
      {ids && selected.length === 0 ? (
        <div className="empty">
          <div>
            <h2>Sua agenda está pronta para novas histórias.</h2>
            <p>Encontre um evento e toque em “Eu vou!” para salvar aqui.</p>
            <Link className="button lime-button" href="/#explorar">
              Descobrir eventos ↗
            </Link>
          </div>
        </div>
      ) : (
        <div className="event-grid">
          {selected.map((e) => (
            <div key={e.id}>
              <EventCard event={e} />
              <div className="agenda-actions">
                <Attendance
                  id={e.id}
                  count={e.interest_count}
                  event={e}
                  disabled={!upcoming(e,new Date(now)) || e.status === "cancelled"}
                  onChange={(going) => {
                    if (!going) setIds(ids!.filter((id) => id !== e.id));
                  }}
                />
                <CalendarDownload id={e.id}/>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

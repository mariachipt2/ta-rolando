"use client";
import { AdminArtists } from "./admin-artists";
import { AdminAgendaSpecial } from './admin-agenda-special';
import { AdminRainAlert } from './admin-rain-alert';
import { AdminInstagramStudio } from './admin-instagram-studio';
import { AdminWeekendThermometer } from './admin-weekend-thermometer';
import { AdminCommandPalette } from './admin-command-palette';
import { AdminStatistics } from './admin-statistics';
import type { EventMetric } from '@/lib/admin-statistics';
import {AdminNavigation,adminSection} from './admin-navigation';
import {useNow} from '@/lib/use-now';
import {AdminSpecialTheme} from './admin-special-theme';
import {AdminNotifications} from './admin-notifications';
import {AdminVenues} from './admin-venues';
import {AdminOrganizers} from './admin-organizers';
import {venueEvent} from '@/lib/venues';
import { request, navigate } from "@/lib/transport";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  LogOut,
  Copy,
  Pencil,
  Trash2,
  Eye,
  BarChart3,
} from "lucide-react";
import type { Event, Category, EventSubmission, SaveState, EventReport } from "@/lib/types";
import { displayDate, upcoming } from "@/lib/dates";
import { EventForm } from "./event-form";
import {AdminEventPreview} from './admin-event-preview';
import { SubmissionList } from "./submission-list";
import { SaveConfirmation, savedTime } from "./save-confirmation";
import {EventHistory} from './event-history';
import {EventTrash} from './event-trash';
import {AdminDiscovery,discoveryHasResults} from './admin-discovery';
import {AdminExport} from './admin-export';
import {AdminPending} from './admin-pending';
import {eventIssues,pendingEventItems} from '@/lib/event-discovery';
import {AdminReports} from './admin-reports';
export function AdminPanel({
  events:allEvents,
  reports,
  categories,
  metrics,
  metricsRetrievedAt,
  submissions,
  saveState,
  draftId,
}: {
  events: Event[];
  reports: EventReport[];
  categories: Category[];
  metrics: EventMetric[];
  metricsRetrievedAt: string;
  submissions: EventSubmission[];
  saveState: SaveState;
  draftId?: string;
}) {
  const now=new Date(useNow());
  const events=allEvents.filter(e=>!e.deleted_at);
  const [historyEvent,setHistoryEvent]=useState<Event|null>(null);
  const [showEnded,setShowEnded]=useState(false);
  const [statusFilter,setStatusFilter]=useState<'all'|'published'|'draft'|'scheduled'|'sold_out'>('all');
  const [categoryFilter,setCategoryFilter]=useState('');
  const [openBotOnly,setOpenBotOnly]=useState(false);
  const [fromDiscovery,setFromDiscovery]=useState(false);
  const [previewEvent,setPreviewEvent]=useState<Event|null>(null);
  const router = useRouter();
  const linkedDraft = draftId ? events.find(event => event.id === draftId && event.status === "draft" && event.slug.startsWith("openbot-")) : undefined;
  const [edit, setEdit] = useState<Partial<Event> | null>(linkedDraft ?? null),
    [tab, setTab] = useState(()=>draftId?"drafts":discoveryHasResults()?"discovery":"events"),
    [error, setError] = useState(draftId && !linkedDraft ? "Este rascunho não está disponível. Confira a lista de rascunhos abaixo." : ""),
    [busy, setBusy] = useState(false),
    [filter, setFilter] = useState(""),
    [category, setCategory] = useState<Partial<Category> | null>(null),
    [stats, setStats] = useState<string | null>(null),
    [reviewId, setReviewId] = useState<string | undefined>(),
    [receipt, setReceipt] = useState(saveState.saved_at),
    [dirty,setDirty]=useState(false);
  const clearDraftLink = () => {
    if (draftId && location.hash.startsWith("#/admin?")) {
      const params = new URLSearchParams(location.hash.split("?")[1]);
      params.delete("rascunho");
      history.replaceState(history.state, "", params.size ? `#/admin?${params}` : "#/admin");
    }
  };
  const refresh = (savedAt: string) => {
    clearDraftLink();
    setReceipt(savedAt);
    if(!edit?.id&&fromDiscovery)setTab('discovery');
    setFromDiscovery(false);
    setHistoryEvent(null);
    setEdit(null);
    setReviewId(undefined);
    router.refresh();
  };
  const pendingEvents=pendingEventItems(events,now),pendingSuggestions=submissions.filter(s=>s.status==='pending').length,pendingReports=reports.filter(r=>r.status==='pending').length;
  const openPending=(event?:Event)=>{if(dirty&&!confirm('Há alterações não salvas. Sair sem salvar?'))return;setReviewId(undefined);setEdit(event||null);setTab(event?'events':'pending')};
  const jumpTab=(next:string)=>{if(next===tab)return;if(dirty&&!confirm('Há alterações não salvas. Sair sem salvar?'))return;setEdit(null);setReviewId(undefined);setShowEnded(false);setTab(next)};
  const endedEvents=events.filter(event=>event.status!=='draft'&&!upcoming(event,now));
  const listedEvents=events.filter(event=>{
    const inView=tab==='drafts'?event.status==='draft':showEnded?event.status!=='draft'&&!upcoming(event,now):event.status==='draft'||upcoming(event,now);
    const matchesStatus=tab!=='events'||statusFilter==='all'||(statusFilter==='sold_out'?!!event.sold_out:event.status===statusFilter);
    const matchesCategory=tab!=='events'||!categoryFilter||event.category_id===categoryFilter;
    return inView&&matchesStatus&&matchesCategory&&(!openBotOnly||tab!=='drafts'||event.slug.startsWith('openbot-'))&&event.title.toLocaleLowerCase('pt-BR').includes(filter.toLocaleLowerCase('pt-BR'));
  });
  const total = events.reduce((n, e) => n + e.interest_count, 0);
  async function remove(e: Event) {
    if (
      !confirm(
        `Mover “${e.title}” para a lixeira? Você poderá restaurá-lo depois, com as marcações preservadas.`,
      )
    )
      return;
    setBusy(true);
    try {
      const r = await request("/api/admin/events", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: e.id }),
      });
      const result=await r.json();
      if (!r.ok||!result.saved_at) throw Error("Não foi possível confirmar a exclusão no Supabase.");
      setReceipt(result.saved_at);
      router.refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="section-heading admin-page-heading">
        <div>
          <span className="eyebrow">PAINEL ADMINISTRATIVO</span>
          <h1>
            Sua agenda, no controle<span className="lime">.</span>
          </h1>
        </div>
        <div className="admin-header-actions">
          <AdminCommandPalette
            events={events}
            onSelectTab={jumpTab}
            onNewEvent={() => {
              if (dirty && !confirm('Há alterações não salvas. Sair sem salvar?')) return;
              setReviewId(undefined);
              setFromDiscovery(false);
              setTab('events');
              setEdit({});
            }}
            onEditEvent={(ev) => {
              if (dirty && !confirm('Há alterações não salvas. Sair sem salvar?')) return;
              setReviewId(undefined);
              setFromDiscovery(false);
              setTab('events');
              setEdit(ev);
            }}
          />
          <AdminNotifications/><button
          className="button secondary"
          onClick={async () => {
            await request("/api/admin/login", { method: "DELETE" });
            location.reload();
          }}
        >
          <LogOut size={17} /> Sair
        </button></div>
      </div>
      <SaveConfirmation at={receipt} />
      <div className="admin-quick-alerts" role="region" aria-label="Ações rápidas do painel">
        <button type="button" className={"admin-quick-card" + (pendingEvents.length > 0 ? " is-alert" : "")} onClick={() => openPending()}>
          <span>Pendências</span>
          <strong>{pendingEvents.length}</strong>
          <small>{pendingEvents.length ? "Revisar agora" : "Tudo em dia"}</small>
        </button>
        <button type="button" className={"admin-quick-card" + (pendingSuggestions > 0 ? " is-alert" : "")} onClick={() => jumpTab("submissions")}>
          <span>Sugestões</span>
          <strong>{pendingSuggestions}</strong>
          <small>{pendingSuggestions ? "Aguardando análise" : "Nenhuma pendente"}</small>
        </button>
        <button type="button" className={"admin-quick-card" + (pendingReports > 0 ? " is-alert" : "")} onClick={() => jumpTab("reports")}>
          <span>Problemas</span>
          <strong>{pendingReports}</strong>
          <small>{pendingReports ? "Reportados" : "Nenhum aberto"}</small>
        </button>
        <button type="button" className="admin-quick-card is-accent" onClick={() => jumpTab("discovery")}>
          <span>Radar de eventos</span>
          <strong>5 sites</strong>
          <small>Socialyte · Sympla · Eventbrite+</small>
        </button>
        <button type="button" className="admin-quick-card is-accent" onClick={() => jumpTab("instagram")}>
          <span>Instagram</span>
          <strong>Artes</strong>
          <small>Gerar Stories e Feed</small>
        </button>
      </div>
      <AdminWeekendThermometer
        events={events}
        now={now}
        onEditEvent={(ev) => {
          if (dirty && !confirm('Há alterações não salvas. Sair sem salvar?')) return;
          setReviewId(undefined);
          setFromDiscovery(false);
          setTab('events');
          setEdit(ev);
        }}
        onNewEvent={() => {
          if (dirty && !confirm('Há alterações não salvas. Sair sem salvar?')) return;
          setReviewId(undefined);
          setFromDiscovery(false);
          setTab('events');
          setEdit({});
        }}
        onOpenInstagram={() => jumpTab('instagram')}
      />
      <div className="stats-grid admin-overview">
        {[
          ["Eventos cadastrados", events.length],
          ["Futuros", events.filter((e) => upcoming(e,now)).length],
          ["Encerrados", events.filter((e) => !upcoming(e,now)).length],
          [
            "Publicados",
            events.filter(
              (e) =>
                e.status === "published" ||
                (e.status === "scheduled" &&
                  !!e.publish_at &&
                  new Date(e.publish_at) <= now),
            ).length,
          ],
          ["Rascunhos", events.filter((e) => e.status === "draft").length],
          ["Marcações “Eu vou!”", total],
        ].map(([t, n]) => (
          <div className="stat" key={t}>
            <span>{t}</span>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <div className="admin-workspace">
      <AdminNavigation selected={tab} counts={{drafts:events.filter(e=>e.status==='draft').length,pending:pendingEvents.length+pendingSuggestions,submissions:pendingSuggestions,reports:reports.filter(r=>r.status==='pending').length,trash:allEvents.filter(e=>e.deleted_at).length}} onSelect={value=>{if(value===tab)return true;if(dirty&&!confirm('Há alterações não salvas. Sair sem salvar?'))return false;setEdit(null);setReviewId(undefined);setShowEnded(false);setTab(value);return true}}/>
      <div className="admin-workspace-content">
      <AdminSectionHeading section={tab}/>
      {error && <p role="alert">{error}</p>}
      {previewEvent&&<AdminEventPreview event={previewEvent} onClose={()=>setPreviewEvent(null)} onEdit={()=>{setReviewId(undefined);setEdit(previewEvent);setPreviewEvent(null);setTab('events')}}/>}
      {historyEvent&&<EventHistory key={historyEvent.id} event={historyEvent} onClose={()=>setHistoryEvent(null)} onSaved={refresh}/>}
      {tab==='export'&&<AdminExport/>}
      {tab==='specials'&&<AdminAgendaSpecial onSaved={setReceipt} onDirtyChange={setDirty}/>}
      {tab==='rain'&&<AdminRainAlert onSaved={setReceipt} onDirtyChange={setDirty}/>}
      {tab==='instagram'&&<AdminInstagramStudio events={allEvents}/>}
      {tab==='theme'&&<AdminSpecialTheme events={allEvents} onSaved={setReceipt} onDirtyChange={setDirty}/>}
      {tab==='artists'&&<AdminArtists onSaved={setReceipt} onDirtyChange={setDirty}/>}
      {tab==='organizers'&&<AdminOrganizers events={allEvents} onSaved={setReceipt} onDirtyChange={setDirty}/>}
      {tab==='venues'&&<AdminVenues events={allEvents} onSaved={setReceipt} onDirtyChange={setDirty} onEvent={v=>{setReviewId(undefined);setEdit({...venueEvent(v),status:'draft'});setTab('events')}}/>}
      <div hidden={tab!=='discovery'}><AdminDiscovery onMarked={setReceipt} events={allEvents} categories={categories} onReview={event=>{setReviewId(undefined);setFromDiscovery(!event.id);setEdit(event);setTab('events')}}/></div>
      {tab==='pending'&&<AdminPending events={events} submissions={submissions} onEdit={event=>openPending(event)} onTrash={event=>void remove(event)} busy={busy} onSubmissions={()=>setTab('submissions')}/>}
      {tab==='trash'&&<EventTrash events={allEvents.filter(e=>!!e.deleted_at)} onSaved={refresh} onHistory={setHistoryEvent}/>}
      {tab==='reports'&&<AdminReports reports={reports} events={allEvents} onSaved={refresh} onEdit={e=>{setReviewId(undefined);setEdit(e);setTab('events')}}/>}
      {(tab === "events"||tab === "drafts") && (
        <>
          {tab==='drafts'&&<p className="notice">Rascunhos salvos no Supabase. Eles só aparecem aqui; use Editar e publicar, escolha Status: Publicado e salve quando estiver pronto.</p>}
          {tab==='drafts'&&<button type="button" className="button secondary" aria-pressed={openBotOnly} onClick={()=>setOpenBotOnly(value=>!value)}>{openBotOnly?'Ver todos os rascunhos':'Importados do OpenBot'} ({events.filter(e=>e.status==='draft'&&e.slug.startsWith('openbot-')).length})</button>}
          <div className="search-row">
            <input
              aria-label="Buscar no painel"
              placeholder="Buscar evento…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            {tab==='events'&&<select aria-label="Filtrar por categoria" className="admin-category-select" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">Todas as categorias</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
            <button
              className="button lime-button"
              disabled={!!edit}
              onClick={() => {
                setReviewId(undefined);
                setEdit({});
              }}
            >
              <Plus size={17} /> Novo evento
            </button>
          </div>
          {!edit&&tab==='events'&&<div className="period-list admin-status-pills" role="group" aria-label="Filtrar por status">{([['all','Todos'],['published','Publicados'],['draft','Rascunhos'],['scheduled','Agendados'],['sold_out','Esgotados']] as const).map(([key,label])=><button key={key} type="button" aria-pressed={statusFilter===key} className={statusFilter===key?'active':''} onClick={()=>setStatusFilter(key)}>{label}</button>)}</div>}
          {!edit&&tab==='events'&&<div className="admin-event-view"><p>{showEnded?'Eventos encerrados':'Próximos eventos e rascunhos'} ({listedEvents.length})</p><button type="button" className="button secondary" aria-pressed={showEnded} onClick={()=>setShowEnded(value=>!value)}><Eye size={16}/>{showEnded?'Voltar aos próximos eventos':`Visualizar encerrados (${endedEvents.length})`}</button></div>}
          {edit ? (
            <EventForm
              key={edit.id || "new"}
              event={edit}
              savedEvents={events}
              initialUnsaved={!edit.id&&fromDiscovery}
              categories={categories}
              onClose={() => {clearDraftLink();if(!edit.id&&fromDiscovery)setTab('discovery');setFromDiscovery(false);setEdit(null)}}
              onSaved={refresh}
              submissionId={reviewId}
              submissionPhoto={submissions.find(s=>s.id===reviewId)?.photo_url}
              onDirtyChange={setDirty}
            />
          ) : (
            <div className="admin-list">
              {listedEvents.map((e) => (
                  <article className="admin-row" key={e.id}>
                    <div>
                      <span className="eyebrow">
                        {
                          {
                            draft: "Rascunho",
                            published: "Publicado",
                            scheduled: "Agendado",
                            cancelled: "Cancelado",
                          }[e.status]
                        }
                        {e.status!=='draft'&&e.status!=='cancelled'&&!upcoming(e,now)&&' · Encerrado'}
                      </span>
                      <h3>{e.title}</h3>{e.sold_out&&<span className="discovery-badge">Ingressos esgotados</span>}
                      {e.slug.startsWith('openbot-')&&<small>Importado do OpenBot</small>}
                      {eventIssues(e).length>0&&<ul className="pending-reasons">{eventIssues(e).map(issue=><li key={issue.type}>{issue.label}</li>)}</ul>}
                      <p>
                        {e.updated_at
                          ? "Salvo no Supabase em " + savedTime(e.updated_at)
                          : "Data de salvamento não disponível."}
                      </p>
                      <p>
                        {displayDate(e.starts_at, e.time_tbd)} · {e.interest_count}{" "}
                        marcações
                      </p>
                    </div>
                    <div className="row-actions">
                      <button
                        className={e.status==='draft'?'button secondary':undefined}
                        title="Editar"
                        aria-label={"Editar " + e.title}
                        onClick={() => {
                          setReviewId(undefined);
                          setEdit(e);
                        }}
                      >
                        <Pencil size={18} /> {e.status==='draft'&&'Editar e publicar'}
                      </button>
                      <button
                        title="Duplicar como rascunho"
                        aria-label={"Duplicar " + e.title}
                        onClick={() =>
                          setEdit({
                            ...e,
                            id: undefined,
                            slug: undefined,
                            title: e.title + " (cópia)",
                            status: "draft",
                            sold_out:false,
                            updated_at: undefined,
                            recurrence_group:undefined,change_notice:"",change_at:undefined,
                          })
                        }
                      >
                        <Copy size={18} />
                      </button>
                      <button
                        title="Estatísticas"
                        aria-label={"Estatísticas de " + e.title}
                        onClick={() => {
                          setStats(e.id);
                          setTab("stats");
                        }}
                      >
                        <BarChart3 size={18} />
                      </button>
                      <button
                        className="button secondary"
                        title="Pré-visualizar"
                        aria-label={"Pré-visualizar " + e.title}
                        onClick={() => setPreviewEvent(e)}
                      >
                        <Eye size={18} /> Ver prévia
                      </button>
                      <button
                        disabled={busy}
                        title="Mover para a lixeira"
                        aria-label={"Mover para a lixeira: " + e.title}
                        onClick={() => remove(e)}
                      >
                        <Trash2 size={18} />
                      </button>
                      <button className="button secondary" title="Histórico de alterações" aria-label={"Histórico de "+e.title} onClick={()=>setHistoryEvent(e)}>Histórico</button>
                    </div>
                  </article>
                ))}
              {listedEvents.length===0 && (
                <div className="empty">
                  {tab==='drafts'?'Nenhum rascunho nesta busca.':showEnded?'Nenhum evento encerrado nesta busca.':'Nenhum evento nesta seleção. Confira a busca ou use Visualizar encerrados para consultar os que já passaram.'}
                </div>
              )}
            </div>
          )}
        </>
      )}
      {tab === "categories" && (
        <>
          <button
            className="button lime-button"
            onClick={() => setCategory({ active: true, icon: "Sparkles" })}
          >
            <Plus size={18} /> Nova categoria
          </button>
          {category && (
            <form
              className="panel category-form"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                const f = new FormData(e.currentTarget);
                try {
                  const r = await request("/api/admin/categories", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      id: category.id,
                      name: f.get("name"),
                      icon: f.get("icon"),
                      active: f.get("active") === "on",
                    }),
                  });
                  const d = await r.json();
                  if (!r.ok) throw Error(d.error);
                  if (!d.saved_at)
                    throw Error(
                      "Não recebemos a confirmação do Supabase. Verifique antes de tentar novamente.",
                    );
                  setReceipt(d.saved_at);
                  setCategory(null);
                  router.refresh();
                } catch (e) {
                  setError(String(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Nome
                <input name="name" required defaultValue={category.name} />
              </label>
              <label>
                Ícone
                <select name="icon" defaultValue={category.icon}>
                  {[
                    "Sparkles",
                    "Music2",
                    "PartyPopper",
                    "Wine",
                    "Utensils",
                    "Theater",
                    "Clapperboard",
                    "Trophy",
                    "Baby",
                    "Store",
                    "Church",
                    "GraduationCap",
                    "Users",
                  ].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  name="active"
                  defaultChecked={category.active}
                />{" "}
                Ativa (desativar oculta seus eventos do público)
              </label>
              <button disabled={busy} className="button primary">
                Salvar categoria
              </button>
              <button
                type="button"
                className="button secondary"
                onClick={() => setCategory(null)}
              >
                Cancelar
              </button>
            </form>
          )}
          <div className="admin-list">
            {categories.map((c) => (
              <div className="admin-row" key={c.id}>
                <strong>{c.name}</strong>
                {c.updated_at&&<small>Salvo em {savedTime(c.updated_at)}</small>}
                <span>{c.active ? "Ativa" : "Inativa"}</span>
                <button
                  className="button secondary"
                  onClick={() => setCategory(c)}
                >
                  Editar
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      {tab === "submissions" && (
        <SubmissionList
          items={submissions}
          onReview={(item) => {
            setReviewId(item.id);
            setEdit({ ...item.event_data, status: "published" });
            setTab("events");
          }}
          onSaved={refresh}
        />
      )}
      {tab === "stats" && (
        <AdminStatistics
          events={allEvents}
          metrics={metrics}
          retrievedAt={metricsRetrievedAt}
          selectedEvent={stats}
          onSelectEvent={setStats}
        />
      )}
      </div>
      </div>
    </>
  );
}






function AdminSectionHeading({section}:{section:string}){const item=adminSection(section);if(!item)return null;const Icon=item.icon;return <header className="admin-section-heading"><span className="admin-section-heading-icon"><Icon size={21}/></span><div><small>{item.group}</small><h2>{item.label}</h2><p>{item.description}</p></div></header>}


"use client";
import { artistName } from '@/lib/artists';
import { fuzzySearchEvents } from '@/lib/fuzzy-search';
import {trendingEvents} from '@/lib/trending';
import {GtaThemeIdentity,GtaThemeRibbon} from './gta-theme-identity';
import { AgendaSpecialBanner } from './agenda-special-banner';
import { RainAlertBanner } from './rain-alert-banner';
import {useNow} from '@/lib/use-now';
import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, LazyMotion, domAnimation, m, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import {
  Search,
  Umbrella,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  SlidersHorizontal,
  Sparkles,
  Flame,
  Route,
  Heart,
  Wallet,
  PartyPopper,
  Sun,
  CalendarDays,
  X,
} from "lucide-react";
import type { Event, Category } from "@/lib/types";
import { upcoming, inPeriod, day, displayDate } from "@/lib/dates";
import { EventCard } from "./event-card";
import {forChildren,isNightlifeCategory} from '@/lib/event-discovery';
import { CategoryIcon } from "./category-icon";
import { PosterZoom } from "./poster-zoom";
import { DailyAgendaPreview } from "./daily-agenda-preview";
import {RolePicker} from './role-picker';
import { PriceFilter } from './price-filter';
import { matchesPrice, type PriceKind } from '@/lib/pricing';
import {DiscoveryCategoryArt} from './discovery-category-art';
import {DiscoveryEventRail} from './discovery-event-rail';
import {liveAndSoonEvents} from '@/lib/event-live-status';
import './discovery-preview.css';

const nightlifePreference = "tr:hide-nightlife";

function HeroEvent({ event }: { event: Event }) {
  const cover = event.cover_url || event.gallery?.[0];
  const [failed, setFailed] = useState(false);
  return (
    <div className="spotlight-event">
    <Link href={"/evento/" + event.slug} className="home-spotlight">
      <div className="home-spotlight-art">
        {cover && !failed ? (
          <>
            <img className="home-spotlight-poster" src={cover} alt="" fetchPriority="high" decoding="async" onError={() => setFailed(true)} />
            <img className="home-spotlight-glow" src={cover} alt="" aria-hidden="true" decoding="async" />
          </>
        ) : <CalendarDays size={46} aria-hidden="true" />}
      </div>
      <div className="home-spotlight-copy">
        <span className="eyebrow">{event.featured ? "Em destaque" : "Na agenda"}</span>
        <strong>{event.title}</strong>
        <span className="home-spotlight-date">{displayDate(event.starts_at, event.time_tbd)}</span>
        <span className="home-spotlight-action">Ver evento <ArrowUpRight size={16} /></span>
      </div>
    </Link>
      {cover && !failed && <PosterZoom src={cover} title={event.title} />}
    </div>
  );
}

function HomeSpotlight({ events }: { events: Event[] }) {
  const [selected, setSelected] = useState(0);
  const direction = useRef(1);
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const reduceMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateY = useSpring(pointerX, { stiffness: 190, damping: 25 });
  const rotateX = useSpring(pointerY, { stiffness: 190, damping: 25 });
  const index = Math.min(selected, events.length - 1);
  const event = events[index];
  if (!event) return null;

  const move = (step: number) => {
    direction.current = Math.sign(step) || 1;
    setSelected((index + step + events.length) % events.length);
  };

  return (
    <section className="home-spotlight-panel" aria-label="Eventos em destaque"
      onPointerMove={e => {
        if (reduceMotion || e.pointerType !== "mouse") return;
        const bounds = e.currentTarget.getBoundingClientRect();
        pointerX.set(((e.clientX - bounds.left) / bounds.width - .5) * 9);
        pointerY.set((.5 - (e.clientY - bounds.top) / bounds.height) * 7);
      }}
      onPointerLeave={() => { pointerX.set(0); pointerY.set(0); }}>
      <LazyMotion features={domAnimation} strict>
        <m.div className="spotlight-stage" style={reduceMotion ? undefined : { rotateX, rotateY }}>
          {events.length > 1 && <div className="spotlight-depth" aria-hidden="true" />}
        <m.div
          key={event.id}
          className={events.length > 1 ? "home-spotlight-swipe" : undefined}
          onPointerDown={e => {
            suppressClick.current = false;
            if (e.pointerType === "touch" && e.isPrimary && events.length > 1) {
              touchStart.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            }
          }}
          onPointerCancel={() => { touchStart.current = null; }}
          onPointerUp={e => {
            const start = touchStart.current;
            touchStart.current = null;
            if (!start || start.id !== e.pointerId) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            if (Math.abs(dx) >= 45 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
              suppressClick.current = true;
              move(dx < 0 ? 1 : -1);
            }
          }}
          onClickCapture={e => {
            if (e.detail && suppressClick.current) {
              suppressClick.current = false;
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          initial={reduceMotion ? false : { opacity: 0, x: direction.current * 24, scale: .98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 27 }}
        >
          <HeroEvent event={event} />
        </m.div>
        </m.div>
      </LazyMotion>
      {events.length > 1 && (
        <div className="home-spotlight-controls">
          <span aria-live="polite" aria-atomic="true">
            {index + 1} de {events.length}
            <span className="home-spotlight-announcement">: {event.title}</span>
          </span>
          <button type="button" aria-label="Destaque anterior" onClick={() => move(-1)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" aria-label="Próximo destaque" onClick={() => move(1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
export function Discover({
  events,
  categories,
  error,
  preview = false,
}: {
  events: Event[];
  categories: Category[];
  error: boolean;
  preview?: boolean;
}) {
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState(""),
    [period, setPeriod] = useState("all"),
    [price, setPrice] = useState<PriceKind>("all"),
    [place, setPlace] = useState(""),
    [date, setDate] = useState(""),
    [childrenOnly,setChildrenOnly]=useState(false),
    [filters, setFilters] = useState(false),
    [limits, setLimits] = useState<Record<string, number>>({});
  const [minPrice, setMinPrice] = useState(''), [maxPrice, setMaxPrice] = useState('');
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [hideNightlife, setHideNightlife] = useState(false);
  useEffect(() => {
    try { setHideNightlife(localStorage.getItem(nightlifePreference) === "1"); } catch {}
  }, []);
  const updateNightlife = (hidden: boolean) => {
    setHideNightlife(hidden);
    if (hidden && isNightlifeCategory(selectedCategory)) setCategory("");
    try {
      if (hidden) localStorage.setItem(nightlifePreference, "1");
      else localStorage.removeItem(nightlifePreference);
    } catch {}
  };
  const categoryPanelId = useId();
  const advancedFilterId = useId();
  const categoryTrigger = useRef<HTMLButtonElement>(null);
  const selectedCategory = categories.find(c => c.id === category);
  const religiousCategory = categories.find(c => c.name === "Eventos religiosos");
  const nightlifeCategories = useMemo(() => new Set(categories.filter(isNightlifeCategory).map(c => c.id)), [categories]);
  const selectCategory = (id: string) => {
    setCategory(id);
    setCategoriesOpen(false);
    categoryTrigger.current?.focus();
  };
  const now=useNow();
  const reduceMotion = useReducedMotion();
  const active = !!(
    childrenOnly ||
    query ||
    category ||
    period !== "all" ||
    price !== "all" || minPrice || maxPrice ||
    place ||
    date
  );
  const future = useMemo(
    () => events.filter(e => !e.sold_out && upcoming(e, new Date(now)) && e.status !== "cancelled" &&
      (!hideNightlife || (!e.nightlife_venue && !nightlifeCategories.has(e.category_id) && !isNightlifeCategory(e.categories)))),
    [events, now, hideNightlife, nightlifeCategories],
  );
  const filteredBase = future.filter(
    (e) =>
      (!childrenOnly || forChildren(e)) &&
      (!category || e.category_id === category) &&
      (period === "all" || inPeriod(e.starts_at, e.ends_at, period,new Date(now))) &&
      matchesPrice(e, price, minPrice, maxPrice) &&
      (!place ||
        artistName(`${e.venue_name} ${e.neighborhood}`)
          .includes(artistName(place))) &&
      (!date ||
        (day(e.starts_at) <= date && day(e.ends_at || e.starts_at) >= date)),
  );
  const filtered = useMemo(
    () => (query.trim() ? fuzzySearchEvents(filteredBase, query) : filteredBase),
    [filteredBase, query],
  );
  const spotlight = useMemo(() => {
    const hasCover = (event: Event) => Boolean(event.cover_url || event.gallery?.[0]);
    return [...future].sort((a, b) =>
      Number(b.featured && hasCover(b)) - Number(a.featured && hasCover(a)) ||
      Number(hasCover(b)) - Number(hasCover(a)) ||
      Date.parse(a.starts_at) - Date.parse(b.starts_at)
    ).slice(0, 4);
  }, [future]);
  const trending = trendingEvents(future,new Date(now));
  const happeningNow = useMemo(() => liveAndSoonEvents(future, now), [future, now]);
  const ranking = [...future]
    .sort(
      (a, b) =>
        b.interest_count - a.interest_count ||
        a.starts_at.localeCompare(b.starts_at),
    )
    .filter((e) => e.interest_count > 0);
  const clear = () => {
    setChildrenOnly(false);
    setQuery("");
    setCategory("");
    setPeriod("all");
    setPrice("all");
    setMinPrice(''); setMaxPrice('');
    setPlace("");
    setDate("");
  };
  const section = (
    title: string,
    subtitle: string,
    list: Event[],
    id?: string,
    rank = false,
  ) => (
    <section className="event-section" id={id} key={title}>
      <div className="section-heading">
        <div>
          <span className="eyebrow">{subtitle}</span>
          <h2>{title}</h2>
        </div>
        <span className="count-pill">
          {list.length} {list.length === 1 ? "rolê" : "rolês"}
        </span>
      </div>
      {list.length ? (
        <div className="event-grid">
          {list.slice(0, rank ? 10 : limits[title] || 6).map((e, i) => (
            <EventCard key={e.id} event={e} rank={rank ? i + 1 : undefined} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <CalendarDays size={27} />
          <div>
            <h3>A próxima boa história ainda vem aí.</h3>
            <p>
              Nenhum evento nesta seleção por enquanto. Volte para descobrir
              novos rolês.
            </p>
          </div>
        </div>
      )}
      {!rank && list.length > (limits[title] || 6) && (
        <button
          className="button secondary load-more"
          onClick={() =>
            setLimits({ ...limits, [title]: (limits[title] || 6) + 6 })
          }
        >
          Mostrar mais eventos
        </button>
      )}
    </section>
  );
  return (
    <div className={preview ? 'discovery-modern' : undefined}>
      <section className="hero shell home-hero">
        <GtaThemeRibbon/>
        <div className="hero-copy">
          <GtaThemeIdentity/>
          <span className="live-label">
            <i /> AGENDA DE IPATINGA
          </span>
          <h1>
            O que tá rolando
            <br />
            em{" "}
            <span>
              Ipatinga<span className="lime">?</span>
            </span>
          </h1>
          <p>
            Shows, festas, cultura e mais em Ipatinga.
          </p>
          <div className="search-row" id="categorias">
            <label className="search">
              <Search size={21} />
              <input
                aria-label="Pesquisar evento"
                placeholder="Busque seu próximo rolê..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button
              className={"button secondary " + (filters || hideNightlife || minPrice || maxPrice ? "selected" : "")}
              onClick={() => setFilters(!filters)}
              aria-expanded={filters}
              aria-controls={advancedFilterId}
            >
              <SlidersHorizontal size={18} /> Filtros
            </button>
          </div>
          <AgendaSpecialBanner/>
          <RainAlertBanner events={future} placement="home"/>
          <LazyMotion features={domAnimation} strict>
          <div className="period-list discovery-quick-filters" role="group" aria-label="Filtros rápidos">
            {[
              ["today", "Hoje"],
              ["weekend", "Fim de semana"],
            ].map(([v, t]) => (
              <m.button
                key={v}
                className={period === v ? "active" : ""}
                aria-pressed={period === v}
                whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                onClick={() => setPeriod(period === v ? "all" : v)}
              >
                {t}
              </m.button>
            ))}
            <m.button
              className={price === "free" ? "active" : ""}
              aria-pressed={price === "free"}
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
              onClick={() => setPrice(price === "free" ? "all" : "free")}
            >
              ✦ Gratuitos
            </m.button>
            <Link href="/roteiro" className="itinerary-shortcut"><Route size={16}/> Roteiro <b className="swipe-new-tag">NOVO</b></Link>
            <Link href="/swipe" className="swipe-shortcut"><Flame size={16}/> Swipe</Link>
            <Link href="/cobertos" className="rain-shortcut"><Umbrella size={16}/> Tá chovendo?</Link>
            {hideNightlife && <m.button className="active" aria-pressed="true" whileTap={reduceMotion ? undefined : { scale: 0.96 }} onClick={() => updateNightlife(false)}>
              Bares e baladas ocultos <X size={15} aria-hidden="true" />
            </m.button>}
          </div>
          <AnimatePresence initial={false}>
            {filters && (
              <m.div
                id={advancedFilterId}
                initial={reduceMotion ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="filter-panel">
                  <label>
                    Período
                    <select aria-label="Período" value={period} onChange={(e) => setPeriod(e.target.value)}>
                      <option value="all">Qualquer dia</option>
                      <option value="today">Hoje</option>
                      <option value="tomorrow">Amanhã</option>
                      <option value="weekend">Fim de semana</option>
                      <option value="week">Próximos 7 dias</option>
                    </select>
                  </label>
                  <label>
                    Data
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </label>
                  <label>
                    Local ou bairro
                    <input
                      value={place}
                      onChange={(e) => setPlace(e.target.value)}
                      placeholder="Ex.: Centro"
                    />
                  </label>
                  <PriceFilter kind={price} min={minPrice} max={maxPrice} onKindChange={setPrice} onMinChange={setMinPrice} onMaxChange={setMaxPrice}/>
                </div>
                <div className="discovery-categories" onKeyDown={e => {
                  if (e.key === 'Escape' && categoriesOpen) {
                    setCategoriesOpen(false);
                    categoryTrigger.current?.focus();
                  }
                }}>
                  <button ref={categoryTrigger} className="category-toggle" aria-expanded={categoriesOpen} aria-controls={categoryPanelId} onClick={() => setCategoriesOpen(!categoriesOpen)}>
                    {selectedCategory ? <CategoryIcon name={selectedCategory.icon} /> : <Sparkles size={20} />}
                    <span><small>Tipo de rolê</small>{selectedCategory?.name || 'Todos os rolês'}</span>
                    <ChevronDown size={18} className="category-chevron" />
                  </button>
                <div className="category-list" id={categoryPanelId} hidden={!categoriesOpen}>
                  <button
                    className={!category ? "selected" : ""}
                    aria-pressed={!category}
                    onClick={() => selectCategory("")}
                  >
                    <Sparkles size={20} /> Todos os rolês
                  </button>
                  {categories.filter(c => !hideNightlife || !isNightlifeCategory(c)).map((c) => (
                    <button
                      key={c.id}
                      className={category === c.id ? "selected" : ""}
                      aria-pressed={category === c.id}
                      onClick={() => selectCategory(c.id)}
                    >
                      <CategoryIcon name={c.icon} />
                      {c.name}
                    </button>
                  ))}
                </div>
                </div>
                <div className="family-filter" role="group" aria-label="Preferências de eventos">
                  <button type="button" className="button secondary" aria-pressed={hideNightlife} onClick={() => updateNightlife(!hideNightlife)}>
                    Ocultar bares e baladas
                  </button>
                  {religiousCategory && <button type="button" className="button secondary" aria-pressed={category === religiousCategory.id}
                    onClick={() => setCategory(category === religiousCategory.id ? "" : religiousCategory.id)}>
                    Eventos religiosos
                  </button>}
                </div>
                <div className="family-filter"><button className={'button secondary '+(childrenOnly?'selected':'')} aria-pressed={childrenOnly} onClick={()=>setChildrenOnly(!childrenOnly)}>Para crianças</button>{childrenOnly&&<small>Somente eventos informados como adequados para crianças. Confira também a classificação indicativa.</small>}</div>
              </m.div>
            )}
          </AnimatePresence>
          </LazyMotion>
        </div>
        <HomeSpotlight events={spotlight} />
      </section>
      {preview && <nav className="shell discovery-category-nav" aria-label="Escolha o tipo de rolê"><div className="discovery-category-heading"><span>QUAL É A SUA VIBE?</span><small>Escolha e explore</small></div><div className="discovery-category-strip"><button type="button" className={!category?'is-selected':''} aria-pressed={!category} onClick={()=>setCategory('')}><DiscoveryCategoryArt icon="Sparkles"/><span>Todos os rolês</span></button>{categories.filter(c=>!hideNightlife||!isNightlifeCategory(c)).map(c=><button type="button" key={c.id} className={category===c.id?'is-selected':''} aria-pressed={category===c.id} onClick={()=>setCategory(category===c.id?'':c.id)}><DiscoveryCategoryArt icon={c.icon}/><span>{c.name}</span></button>)}</div></nav>}
      {!active && future.length > 0 && (
        <section className="shell itinerary-promo-home" aria-label="Novidade: Montador de Roteiro da Noite">
          <div className="itinerary-promo-card">
            <div className="itinerary-promo-copy">
              <span className="itinerary-promo-badge">
                <Route size={14} aria-hidden="true" /> NOVIDADE · ESQUENTA → ROLÊ PRINCIPAL
              </span>
              <h2>
                Monte o roteiro completo da sua noite em 1 clique<span className="lime">.</span>
              </h2>
              <p>
                Escolha a vibe e o site encaixa duas paradas em Ipatinga sem choque de horário,
                calculando a distância entre os bairros e a estimativa de gasto por pessoa.
              </p>
            </div>
            <div className="itinerary-promo-vibes" aria-label="Escolha uma vibe para montar o roteiro">
              <Link href="/roteiro?vibe=casal" className="itinerary-vibe-pill">
                <Heart size={16} aria-hidden="true" />
                <span>
                  <strong>Casal</strong>
                  <small>Clima a dois</small>
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/roteiro?vibe=economica" className="itinerary-vibe-pill">
                <Wallet size={16} aria-hidden="true" />
                <span>
                  <strong>Galera econômica</strong>
                  <small>Gastando pouco</small>
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/roteiro?vibe=noitada" className="itinerary-vibe-pill">
                <PartyPopper size={16} aria-hidden="true" />
                <span>
                  <strong>Noitada completa</strong>
                  <small>Bar + show/festa</small>
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/roteiro?vibe=familia" className="itinerary-vibe-pill">
                <Sun size={16} aria-hidden="true" />
                <span>
                  <strong>Tarde em família</strong>
                  <small>Leve e livre</small>
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}
      {!active && future.length > 0 && (
        <section className="shell swipe-promo-home" aria-label="Novidade: Swipe de rolês">
          <Link href="/swipe" className="swipe-promo-card">
            <div className="swipe-promo-copy">
              <span className="swipe-promo-badge">
                <Flame size={14} aria-hidden="true" /> NOVIDADE · MODO SWIPE
              </span>
              <h2>
                Bora ou passa? Escolha seu próximo rolê arrastando<span className="lime">.</span>
              </h2>
              <p>
                Arraste pra direita nos eventos que têm a sua cara, monte sua lista de Matches em
                segundos e mande pronta pra turma no WhatsApp ou nos Stories.
              </p>
              <span className="button lime-button swipe-promo-cta">
                Experimentar o Swipe <ArrowUpRight size={18} aria-hidden="true" />
              </span>
            </div>
            <div className="swipe-promo-fan" aria-hidden="true">
              {spotlight.slice(0, 3).map((ev, idx) => {
                const img = ev.cover_url || ev.gallery?.[0];
                return (
                  <div key={ev.id} className={`swipe-fan-card fan-${idx}`}>
                    {img ? (
                      <img src={img} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <div className="swipe-fan-fallback">
                        <Flame size={24} />
                      </div>
                    )}
                    {idx === 1 && <span className="swipe-fan-stamp">BORA!</span>}
                  </div>
                );
              })}
            </div>
          </Link>
        </section>
      )}
      {!active && happeningNow.length > 0 && (
        <LazyMotion features={domAnimation} strict>
          <m.div
            className="shell live-now-home"
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {preview ? (
              <DiscoveryEventRail
                events={happeningNow.slice(0, 8)}
                title="Rolando agora & em breve"
                subtitle="ACONTECENDO AGORA OU NAS PRÓXIMAS 2H"
                id="agora"
              />
            ) : (
              section(
                "Rolando agora & em breve",
                "ACONTECENDO AGORA OU NAS PRÓXIMAS 2H",
                happeningNow,
                "agora",
              )
            )}
          </m.div>
        </LazyMotion>
      )}
      {preview && !active && trending.length>0 && <div className="shell"><DiscoveryEventRail events={trending.slice(0,10)} ranked title="Tá Bombando" subtitle="OS MAIS EXPLORADOS · ÚLTIMOS 7 DIAS" id="bombando"/></div>}
      {(!preview||!active)&&<div className="shell role-picker-home"><RolePicker events={future} categories={categories} error={error}/></div>}
      <div id="explorar">
        {error&&<p className="shell notice" role="alert">Não conseguimos consultar os eventos agora. Recarregue a página em alguns instantes.</p>}
        <LazyMotion features={domAnimation} strict>
          <AnimatePresence initial={false}>
            {active&&<m.div
              className="shell agenda-filter-summary"
              initial={reduceMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.18 }}
            >
              <p role="status">{filtered.length} {filtered.length===1?'evento encontrado':'eventos encontrados'} com os filtros selecionados.</p>
              <button className="clear" onClick={clear}><X size={15}/> Limpar filtros</button>
            </m.div>}
          </AnimatePresence>
        </LazyMotion>
        <DailyAgendaPreview key={JSON.stringify([query,category,price,minPrice,maxPrice,place,childrenOnly,hideNightlife])} initialView={query.trim()?'all':'day'} events={filtered} now={now} period={period} dateFilter={date} onViewChange={()=>{setPeriod('all');setDate('')}}/>
      </div>
      {!active&&<div className="shell discovery editorial-discovery">
        {preview ? <>
          <DiscoveryEventRail events={future.filter(e=>e.featured).slice(0,8)} title="Vale colocar na agenda" subtitle="NOSSA SELEÇÃO DA SEMANA"/>
          <DiscoveryEventRail events={ranking.slice(0,6)} title="A turma já marcou" subtitle="OS ROLÊS QUE A GALERA QUER"/>
        </> : <>
          {future.some(e=>e.featured)&&section("Destaques da semana","VALE COLOCAR NA AGENDA",future.filter(e=>e.featured).slice(0,3))}
          {trending.length>0&&section("Tá Bombando!","VISUALIZAÇÕES E CLIQUES · ÚLTIMOS 7 DIAS",trending.slice(0,3),"bombando")}
          {ranking.length>0&&section("Mais aguardados","OS ROLÊS QUE A GALERA QUER",ranking.slice(0,3),"top10",true)}
        </>}
      </div>}

    </div>
  );
}

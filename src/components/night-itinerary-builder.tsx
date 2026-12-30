"use client";
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  m,
  useReducedMotion,
} from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Heart,
  MapPin,
  MessageCircle,
  Navigation,
  PartyPopper,
  RefreshCw,
  Route,
  Shuffle,
  Sparkles,
  Sun,
  Umbrella,
  Users,
  Wallet,
} from 'lucide-react';
import type { Event } from '@/lib/types';
import { displayDate, eventTime } from '@/lib/dates';
import { formatMoney } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { getEventLiveStatus } from '@/lib/event-live-status';
import { programLink } from '@/lib/event-selection';
import { buildWhatsappShareUrl } from '@/lib/whatsapp-invite';
import {
  ITINERARY_VIBES,
  buildItineraryCombos,
  buildItineraryWhatsappText,
  createItineraryCombo,
  findAlternativeStops,
  formatTotalWithExtras,
  getVibeDefinition,
  listItineraryDays,
  parseVibeParam,
  type ItineraryCombo,
  type ItineraryVibe,
} from '@/lib/night-itinerary';
import { EnvironmentBadge } from './environment-badge';
import { LiveStatusBadge } from './live-status-badge';
import { ShareProgramStories } from './share-program-stories';

function VibeIcon({ vibe }: { vibe: ItineraryVibe }) {
  if (vibe === 'casal') return <Heart size={20} aria-hidden="true" />;
  if (vibe === 'economica') return <Wallet size={20} aria-hidden="true" />;
  if (vibe === 'noitada') return <PartyPopper size={20} aria-hidden="true" />;
  return <Sun size={20} aria-hidden="true" />;
}

function formatGapHours(gapMinutes: number): string {
  const h = Math.floor(gapMinutes / 60);
  const m = gapMinutes % 60;
  if (h <= 0) return `${m} min de intervalo`;
  if (m === 0) return `${h}h entre um início e outro`;
  return `${h}h${String(m).padStart(2, '0')} entre um início e outro`;
}

function StopCard({
  role,
  stepNumber,
  roleLabel,
  event,
  costLabel,
  isFree,
  nowMs,
  alternativesCount,
  onSwap,
}: {
  role: 'warmup' | 'main';
  stepNumber: number;
  roleLabel: string;
  event: Event;
  costLabel: string;
  isFree: boolean;
  nowMs: number;
  alternativesCount: number;
  onSwap: () => void;
}) {
  const cover = event.cover_url || event.gallery?.[0];
  const live = getEventLiveStatus(event, nowMs);

  return (
    <article className={`itinerary-stop-card is-${role}`}>
      <div className="itinerary-stop-head">
        <span className="itinerary-step-pill">
          <b>{stepNumber}</b> {roleLabel}
        </span>
        <span className="itinerary-time-pill">
          <Clock size={14} aria-hidden="true" /> {eventTime(event)}
        </span>
      </div>

      <div className="itinerary-stop-body">
        <Link href={`/evento/${event.slug}`} className="itinerary-stop-poster">
          {cover ? (
            <img src={cover} alt={event.title} loading="lazy" decoding="async" />
          ) : (
            <div className="itinerary-poster-fallback">
              <span>tá rolando</span>
            </div>
          )}
        </Link>

        <div className="itinerary-stop-info">
          <div className="itinerary-stop-tags">
            <span className="eyebrow">{event.categories?.name || 'Rolê'}</span>
            {live && <LiveStatusBadge status={live} compact />}
          </div>

          <h3>
            <Link href={`/evento/${event.slug}`}>{event.title}</Link>
          </h3>

          <p className="itinerary-stop-place">
            <MapPin size={15} aria-hidden="true" />
            <span>
              {event.venue_name}
              {event.neighborhood ? ` · ${event.neighborhood}` : ''}
            </span>
          </p>

          <p className="itinerary-stop-date">
            <CalendarDays size={14} aria-hidden="true" />
            <span>{displayDate(event.starts_at, event.time_tbd)}</span>
          </p>

          <div className="itinerary-stop-meta">
            <span className={`itinerary-cost-badge ${isFree ? 'is-free' : ''}`}>
              {costLabel}
            </span>
            <EnvironmentBadge value={event.environment} compact />
          </div>
        </div>
      </div>

      <div className="itinerary-stop-actions">
        <Link href={`/evento/${event.slug}`} className="button secondary">
          Ver detalhes <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        {alternativesCount > 0 && (
          <button
            type="button"
            className="button secondary itinerary-swap-btn"
            onClick={onSwap}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Trocar {role === 'warmup' ? 'esquenta' : 'principal'} ({alternativesCount})
          </button>
        )}
      </div>
    </article>
  );
}

export function NightItineraryBuilder({
  events,
  error = false,
  initialVibe,
}: {
  events: Event[];
  error?: boolean;
  initialVibe?: string | null;
}) {
  const nowMs = useNow();
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const reduceMotion = useReducedMotion();

  const [vibe, setVibe] = useState<ItineraryVibe>(() => parseVibeParam(initialVibe));
  const [selectedDay, setSelectedDay] = useState<string>('auto');
  const [onlyCovered, setOnlyCovered] = useState(false);
  const [comboIndex, setComboIndex] = useState(0);
  const [customCombo, setCustomCombo] = useState<ItineraryCombo | null>(null);
  const [includeExtras, setIncludeExtras] = useState(true);
  const [customExtra, setCustomExtra] = useState<number | null>(null);
  const [peopleCount, setPeopleCount] = useState<number>(2);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialVibe) {
      const parsed = parseVibeParam(initialVibe);
      setVibe(parsed);
      setPeopleCount(parsed === 'casal' ? 2 : parsed === 'familia' ? 3 : 1);
      setCustomExtra(null);
      setCustomCombo(null);
      setComboIndex(0);
    }
  }, [initialVibe]);

  const vibeDef = useMemo(() => getVibeDefinition(vibe), [vibe]);
  const extraPerPerson = customExtra ?? vibeDef.suggestedExtraPerPerson;

  const availableDays = useMemo(
    () => listItineraryDays(events, vibe, onlyCovered, now),
    [events, vibe, onlyCovered, now],
  );

  const effectiveDayKey =
    selectedDay !== 'auto' && availableDays.some((d) => d.dayKey === selectedDay)
      ? selectedDay
      : undefined;

  const combos = useMemo(
    () =>
      buildItineraryCombos(events, {
        vibe,
        dayKey: effectiveDayKey,
        onlyCovered,
        now,
        limit: 16,
      }),
    [events, vibe, effectiveDayKey, onlyCovered, now],
  );

  const activeCombo = useMemo(() => {
    if (customCombo) return customCombo;
    if (!combos.length) return null;
    return combos[comboIndex % combos.length] || combos[0];
  }, [customCombo, combos, comboIndex]);

  const warmupAlternatives = useMemo(
    () =>
      activeCombo
        ? findAlternativeStops(events, activeCombo, 'warmup', onlyCovered, now)
        : [],
    [events, activeCombo, onlyCovered, now],
  );

  const mainAlternatives = useMemo(
    () =>
      activeCombo
        ? findAlternativeStops(events, activeCombo, 'main', onlyCovered, now)
        : [],
    [events, activeCombo, onlyCovered, now],
  );

  const selectVibe = (next: ItineraryVibe) => {
    setVibe(next);
    setSelectedDay('auto');
    setComboIndex(0);
    setCustomCombo(null);
    setCustomExtra(null);
    setPeopleCount(next === 'casal' ? 2 : next === 'familia' ? 3 : 1);
  };

  const shuffleCombo = () => {
    setCustomCombo(null);
    if (combos.length <= 1) return;
    setComboIndex((prev) => (prev + 1) % combos.length);
  };

  const swapStop = (role: 'warmup' | 'main') => {
    if (!activeCombo) return;
    const list = role === 'warmup' ? warmupAlternatives : mainAlternatives;
    if (!list.length) return;
    const nextEvent = list[0];
    const nextCombo =
      role === 'warmup'
        ? createItineraryCombo(nextEvent, activeCombo.main, vibe, now)
        : createItineraryCombo(activeCombo.warmup, nextEvent, vibe, now);
    setCustomCombo(nextCombo);
  };

  const sharedUrl = useMemo(() => {
    if (!activeCombo || typeof window === 'undefined') return '';
    try {
      return programLink(
        window.location.href,
        [activeCombo.warmup.id, activeCombo.main.id],
        `Roteiro ${vibeDef.label} · ${activeCombo.dayLabel}`,
      );
    } catch {
      return '';
    }
  }, [activeCombo, vibeDef.label]);

  const whatsappHref = useMemo(() => {
    if (!activeCombo) return '#';
    const text = buildItineraryWhatsappText(activeCombo, {
      includeExtras,
      extraPerPerson,
      shareUrl: sharedUrl || undefined,
    });
    return buildWhatsappShareUrl(text);
  }, [activeCombo, includeExtras, extraPerPerson, sharedUrl]);

  const copyItineraryLink = async () => {
    if (!sharedUrl) return;
    try {
      await navigator.clipboard.writeText(sharedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const perPersonTotalLabel = activeCombo
    ? formatTotalWithExtras(
        activeCombo.ticketsMin,
        activeCombo.ticketsMax,
        extraPerPerson,
        includeExtras,
        activeCombo.anyUnknownTicket,
      )
    : '';

  const groupMin = activeCombo
    ? (activeCombo.ticketsMin + (includeExtras ? extraPerPerson : 0)) * peopleCount
    : 0;
  const groupMax = activeCombo
    ? (activeCombo.ticketsMax + (includeExtras ? extraPerPerson : 0)) * peopleCount
    : 0;

  return (
    <div className="shell page itinerary-page">
      <div className="itinerary-hero">
        <Link className="back" href="/">
          <ArrowLeft size={17} /> Voltar para a agenda
        </Link>
        <span className="eyebrow">PLANEJADOR INTELIGENTE · ESQUENTA + PRINCIPAL</span>
        <h1>
          Roteiro da noite<span className="lime">.</span>
        </h1>
        <p className="itinerary-lead">
          Escolha a vibe e o site monta um combo de 2 paradas em Ipatinga com horários que não
          batem, distância real entre os lugares e estimativa de gasto.
        </p>
      </div>

      {/* 1. Escolha da Vibe */}
      <section className="itinerary-vibe-section" aria-label="Escolha a vibe do roteiro">
        <div className="itinerary-section-head">
          <span>1. QUAL É A VIBE DE HOJE?</span>
        </div>
        <div className="itinerary-vibe-grid" role="radiogroup" aria-label="Vibe do roteiro">
          {ITINERARY_VIBES.map((item) => {
            const active = vibe === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`itinerary-vibe-card ${active ? 'is-active' : ''}`}
                onClick={() => selectVibe(item.id)}
              >
                <div className="itinerary-vibe-top">
                  <span className="itinerary-vibe-icon">
                    <VibeIcon vibe={item.id} />
                  </span>
                  <span className="itinerary-vibe-badge">{item.badge}</span>
                </div>
                <strong>{item.label}</strong>
                <small>{item.tagline}</small>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Filtro de dia + Cobertos */}
      <section className="itinerary-day-bar" aria-label="Escolha o dia">
        <div className="itinerary-day-pills">
          <button
            type="button"
            className={selectedDay === 'auto' ? 'is-active' : ''}
            aria-pressed={selectedDay === 'auto'}
            onClick={() => {
              setSelectedDay('auto');
              setComboIndex(0);
              setCustomCombo(null);
            }}
          >
            <Sparkles size={15} aria-hidden="true" /> Melhor encaixe
          </button>
          {availableDays.map((d) => (
            <button
              key={d.dayKey}
              type="button"
              className={selectedDay === d.dayKey ? 'is-active' : ''}
              aria-pressed={selectedDay === d.dayKey}
              onClick={() => {
                setSelectedDay(d.dayKey);
                setComboIndex(0);
                setCustomCombo(null);
              }}
            >
              {d.shortLabel} <small>({d.comboCount})</small>
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`itinerary-rain-toggle ${onlyCovered ? 'is-active' : ''}`}
          aria-pressed={onlyCovered}
          onClick={() => {
            setOnlyCovered((v) => !v);
            setComboIndex(0);
            setCustomCombo(null);
          }}
        >
          <Umbrella size={15} aria-hidden="true" /> Só locais cobertos
        </button>
      </section>

      {error ? (
        <div className="panel" role="alert">
          <p>Não foi possível carregar os eventos agora. Atualize a página para tentar novamente.</p>
        </div>
      ) : !activeCombo ? (
        <section className="panel itinerary-empty">
          <Route size={34} className="lime" aria-hidden="true" />
          <h2>Ainda não há 2 rolês compatíveis nesse filtro</h2>
          <p>
            Para montar o combo Esquenta → Principal precisamos de pelo menos dois eventos no mesmo
            dia com horários que não conflitem.
          </p>
          <div className="share-buttons">
            {onlyCovered && (
              <button
                type="button"
                className="button lime-button"
                onClick={() => setOnlyCovered(false)}
              >
                Incluir locais ao ar livre
              </button>
            )}
            {vibe !== 'noitada' && (
              <button
                type="button"
                className="button secondary"
                onClick={() => selectVibe('noitada')}
              >
                Testar vibe Noitada completa
              </button>
            )}
            <Link href="/" className="button secondary">
              Ver agenda completa
            </Link>
          </div>
        </section>
      ) : (
        <LazyMotion features={domAnimation} strict>
          <div className="itinerary-workspace">
            {/* Coluna principal: Linha do tempo das 2 paradas */}
            <div className="itinerary-timeline-col">
              <div className="itinerary-combo-toolbar">
                <div className="itinerary-combo-headline">
                  <span className="itinerary-day-chip">
                    <CalendarDays size={14} aria-hidden="true" /> {activeCombo.dayLabel}
                  </span>
                  <p>{activeCombo.reason}</p>
                </div>

                {combos.length > 1 && (
                  <div className="itinerary-combo-switcher">
                    <button
                      type="button"
                      className="itinerary-nav-arrow"
                      aria-label="Combo anterior"
                      onClick={() => {
                        setCustomCombo(null);
                        setComboIndex((prev) => (prev - 1 + combos.length) % combos.length);
                      }}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <span className="itinerary-combo-count">
                      {customCombo
                        ? 'Personalizado'
                        : `Combo ${(comboIndex % combos.length) + 1}/${combos.length}`}
                    </span>
                    <button
                      type="button"
                      className="itinerary-nav-arrow"
                      aria-label="Próximo combo"
                      onClick={shuffleCombo}
                    >
                      <ChevronRight size={18} />
                    </button>
                    <button
                      type="button"
                      className="button lime-button itinerary-shuffle-btn"
                      onClick={shuffleCombo}
                    >
                      <Shuffle size={16} aria-hidden="true" /> Outro combo
                    </button>
                  </div>
                )}
              </div>

              <AnimatePresence mode="wait">
                <m.div
                  key={activeCombo.id}
                  className="itinerary-stops-flow"
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                  }
                >
                  <StopCard
                    role="warmup"
                    stepNumber={1}
                    roleLabel="ESQUENTA · 1ª PARADA"
                    event={activeCombo.warmup}
                    costLabel={activeCombo.warmupCost.label}
                    isFree={activeCombo.warmupCost.isFree}
                    nowMs={nowMs}
                    alternativesCount={warmupAlternatives.length}
                    onSwap={() => swapStop('warmup')}
                  />

                  {/* Ponte de deslocamento entre Parada 1 e Parada 2 */}
                  <div className="itinerary-bridge" aria-label="Deslocamento entre os dois locais">
                    <div className="itinerary-bridge-line" aria-hidden="true" />
                    <div className="itinerary-bridge-card">
                      <div className="itinerary-bridge-metrics">
                        <span className="itinerary-bridge-dist">
                          <Car size={15} aria-hidden="true" />
                          <strong>{activeCombo.distanceLabel}</strong> · {activeCombo.travelLabel}
                        </span>
                        <span className="itinerary-bridge-gap">
                          <Clock size={14} aria-hidden="true" />{' '}
                          {formatGapHours(activeCombo.gapMinutes)}
                        </span>
                      </div>
                      <a
                        href={activeCombo.mapsRouteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="itinerary-route-link"
                      >
                        <Navigation size={14} aria-hidden="true" /> Trajeto no Maps ↗
                      </a>
                    </div>
                  </div>

                  <StopCard
                    role="main"
                    stepNumber={2}
                    roleLabel="ROLÊ PRINCIPAL · 2ª PARADA"
                    event={activeCombo.main}
                    costLabel={activeCombo.mainCost.label}
                    isFree={activeCombo.mainCost.isFree}
                    nowMs={nowMs}
                    alternativesCount={mainAlternatives.length}
                    onSwap={() => swapStop('main')}
                  />
                </m.div>
              </AnimatePresence>
            </div>

            {/* Coluna lateral: Resumo financeiro + Compartilhamento */}
            <aside className="itinerary-summary-col" aria-label="Estimativa de custos e envio">
              <div className="panel itinerary-budget-panel">
                <span className="eyebrow">CALCULADORA DO ROLÊ</span>
                <h2>Quanto vai dar?</h2>

                <div className="itinerary-budget-rows">
                  <div className="itinerary-budget-row">
                    <span>1ª parada ({activeCombo.warmup.venue_name})</span>
                    <strong>{activeCombo.warmupCost.label}</strong>
                  </div>
                  <div className="itinerary-budget-row">
                    <span>2ª parada ({activeCombo.main.venue_name})</span>
                    <strong>{activeCombo.mainCost.label}</strong>
                  </div>
                  <div className="itinerary-budget-row is-subtotal">
                    <span>Soma das entradas</span>
                    <strong>{activeCombo.ticketsSummaryLabel}</strong>
                  </div>
                </div>

                <div className="itinerary-extras-box">
                  <label className="itinerary-extras-toggle">
                    <input
                      type="checkbox"
                      checked={includeExtras}
                      onChange={(e) => setIncludeExtras(e.target.checked)}
                    />
                    <span>
                      <strong>Somar consumo estimado</strong>
                      <small>{vibeDef.extraDescription}</small>
                    </span>
                  </label>

                  {includeExtras && (
                    <div className="itinerary-extra-presets" role="group" aria-label="Faixa de consumo por pessoa">
                      {[35, 50, 65, 80, 120].map((val) => (
                        <button
                          key={val}
                          type="button"
                          className={extraPerPerson === val ? 'is-active' : ''}
                          onClick={() => setCustomExtra(val)}
                        >
                          +{formatMoney(val).replace(',00', '')}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="itinerary-total-highlight">
                  <div>
                    <small>ESTIMATIVA POR PESSOA</small>
                    <strong className="itinerary-total-value">{perPersonTotalLabel}</strong>
                  </div>

                  <div className="itinerary-people-selector" role="group" aria-label="Quantidade de pessoas">
                    {[
                      { n: 1, label: '1 pessoa' },
                      { n: 2, label: '2 (Casal)' },
                      { n: 4, label: '4 (Galera)' },
                    ].map((opt) => (
                      <button
                        key={opt.n}
                        type="button"
                        className={peopleCount === opt.n ? 'is-active' : ''}
                        onClick={() => setPeopleCount(opt.n)}
                      >
                        <Users size={13} aria-hidden="true" /> {opt.label}
                      </button>
                    ))}
                  </div>

                  {peopleCount > 1 && (
                    <p className="itinerary-group-total">
                      Total para {peopleCount} pessoas:{' '}
                      <b>
                        {activeCombo.anyUnknownTicket ? 'A partir de ' : ''}
                        {groupMin === groupMax
                          ? formatMoney(groupMin)
                          : `${formatMoney(groupMin)} a ${formatMoney(groupMax)}`}
                      </b>
                    </p>
                  )}
                </div>

                <div className="itinerary-share-actions">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="button lime-button itinerary-wa-btn"
                  >
                    <MessageCircle size={18} aria-hidden="true" /> Mandar roteiro no WhatsApp
                  </a>

                  <div className="itinerary-secondary-actions">
                    {sharedUrl && (
                      <button
                        type="button"
                        className="button secondary"
                        onClick={copyItineraryLink}
                      >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                        {copied ? 'Link copiado!' : 'Copiar link'}
                      </button>
                    )}
                    <a
                      href={activeCombo.mapsRouteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button secondary"
                    >
                      <Navigation size={16} aria-hidden="true" /> Abrir rota completa
                    </a>
                  </div>

                  <ShareProgramStories
                    key={activeCombo.id + vibe}
                    events={[activeCombo.warmup, activeCombo.main]}
                    title={`Roteiro ${vibeDef.label} · ${activeCombo.dayLabel}`}
                    disabled={error}
                  />
                </div>
              </div>
            </aside>
          </div>
        </LazyMotion>
      )}
    </div>
  );
}

"use client";
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  m,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Copy,
  Check,
  Flame,
  Heart,
  MapPin,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Trash2,
  Umbrella,
  X,
} from 'lucide-react';
import type { Event } from '@/lib/types';
import { displayDate } from '@/lib/dates';
import { useNow } from '@/lib/use-now';
import { getEventLiveStatus } from '@/lib/event-live-status';
import { programLink, selectedEvents } from '@/lib/event-selection';
import {
  SWIPE_LIKES_KEY,
  buildSwipeQueue,
  sanitizeLikedIds,
  type SwipeFilter,
} from '@/lib/swipe-deck';
import { EnvironmentBadge } from './environment-badge';
import { LiveStatusBadge } from './live-status-badge';
import { ShareProgramStories } from './share-program-stories';

type SwipeHistoryEntry = {
  id: string;
  action: 'like' | 'pass';
};

const FILTERS: { key: SwipeFilter; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'weekend', label: 'Fim de semana' },
  { key: 'free', label: 'Gratuitos' },
  { key: 'covered', label: 'Cobertos' },
];

function SwipeTopCard({
  event,
  nowMs,
  reduceMotion,
  onDecision,
}: {
  event: Event;
  nowMs: number;
  reduceMotion: boolean | null;
  onDecision: (action: 'like' | 'pass') => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], [-14, 0, 14]);
  const likeOpacity = useTransform(x, [25, 115], [0, 1]);
  const passOpacity = useTransform(x, [-115, -25], [1, 0]);
  const cover = event.cover_url || event.gallery?.[0];
  const liveStatus = getEventLiveStatus(event, nowMs);

  return (
    <m.article
      className="swipe-card is-top"
      style={reduceMotion ? undefined : { x, rotate }}
      drag={reduceMotion ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={(_, info) => {
        if (info.offset.x > 95 || info.velocity.x > 520) {
          onDecision('like');
        } else if (info.offset.x < -95 || info.velocity.x < -520) {
          onDecision('pass');
        }
      }}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={
        reduceMotion
          ? undefined
          : {
              opacity: 0,
              scale: 0.9,
              transition: { duration: 0.18 },
            }
      }
      transition={
        reduceMotion
          ? { duration: 0 }
          : { type: 'spring', stiffness: 320, damping: 26 }
      }
    >
      <m.span
        className="swipe-stamp is-like"
        style={reduceMotion ? { opacity: 0 } : { opacity: likeOpacity }}
        aria-hidden="true"
      >
        BORA!
      </m.span>
      <m.span
        className="swipe-stamp is-pass"
        style={reduceMotion ? { opacity: 0 } : { opacity: passOpacity }}
        aria-hidden="true"
      >
        PASSO
      </m.span>

      <div className="swipe-card-art">
        {cover ? (
          <>
            <img
              className="swipe-card-backdrop"
              src={cover}
              alt=""
              aria-hidden="true"
              draggable={false}
            />
            <img
              className="swipe-card-poster"
              src={cover}
              alt={event.title}
              draggable={false}
            />
          </>
        ) : (
          <div className="swipe-card-placeholder">
            <Flame size={44} aria-hidden="true" />
            <span>tá rolando</span>
          </div>
        )}
        <div className="swipe-card-badges">
          {liveStatus && <LiveStatusBadge status={liveStatus} compact />}
          <span className={'swipe-price-pill' + (event.is_free ? ' is-free' : '')}>
            {event.is_free ? 'Entrada gratuita' : event.price || 'Evento pago'}
          </span>
        </div>
      </div>

      <div className="swipe-card-info">
        <span className="eyebrow">{event.categories?.name || 'Evento'}</span>
        <h2>{event.title}</h2>
        <p>
          <CalendarDays size={15} aria-hidden="true" />{' '}
          {displayDate(event.starts_at, event.time_tbd)}
        </p>
        <p>
          <MapPin size={15} aria-hidden="true" /> {event.venue_name}
          {event.neighborhood ? ` · ${event.neighborhood}` : ''}
        </p>
        <div className="swipe-card-meta-row">
          <EnvironmentBadge value={event.environment} compact />
          <Link href={`/evento/${event.slug}`} className="swipe-details-link">
            Ver detalhes <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </m.article>
  );
}

export function SwipeDeck({
  events,
  error = false,
}: {
  events: Event[];
  error?: boolean;
}) {
  const nowMs = useNow();
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const reduceMotion = useReducedMotion();

  const [filter, setFilter] = useState<SwipeFilter>('all');
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [passedIds, setPassedIds] = useState<string[]>([]);
  const [history, setHistory] = useState<SwipeHistoryEntry[]>([]);
  const [view, setView] = useState<'deck' | 'matches'>('deck');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(SWIPE_LIKES_KEY) || '[]');
      setLikedIds(sanitizeLikedIds(stored));
    } catch {}
  }, []);

  const persistLikes = (next: string[]) => {
    const clean = sanitizeLikedIds(next);
    setLikedIds(clean);
    try {
      localStorage.setItem(SWIPE_LIKES_KEY, JSON.stringify(clean));
    } catch {}
  };

  const dismissedSet = useMemo(
    () => new Set([...likedIds, ...passedIds].map((id) => id.toLowerCase())),
    [likedIds, passedIds],
  );

  const queue = useMemo(
    () => buildSwipeQueue(events, now, filter, dismissedSet),
    [events, now, filter, dismissedSet],
  );

  const likedEvents = useMemo(
    () => selectedEvents(likedIds, events, now),
    [likedIds, events, now],
  );

  const currentCard = queue[0] || null;
  const nextCard = queue[1] || null;

  const decide = (action: 'like' | 'pass') => {
    if (!currentCard) return;
    const id = currentCard.id.toLowerCase();
    setHistory((old) => [...old, { id, action }]);
    if (action === 'like') {
      persistLikes([id, ...likedIds]);
    } else {
      setPassedIds((old) => [...old, id]);
    }
  };

  const undo = () => {
    const last = history.at(-1);
    if (!last) return;
    setHistory((old) => old.slice(0, -1));
    if (last.action === 'like') {
      persistLikes(likedIds.filter((id) => id !== last.id));
    } else {
      setPassedIds((old) => old.filter((id) => id !== last.id));
    }
  };

  useEffect(() => {
    if (view !== 'deck') return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) {
        return;
      }
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        decide('like');
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        decide('pass');
      } else if (ev.key === 'Backspace') {
        ev.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const sharedUrl = useMemo(() => {
    if (!likedEvents.length || typeof window === 'undefined') return '';
    try {
      return programLink(
        window.location.href,
        likedEvents.map((e) => e.id),
        'Meus matches de rolê em Ipatinga',
      );
    } catch {
      return '';
    }
  }, [likedEvents]);

  const copySharedLink = async () => {
    if (!sharedUrl) return;
    try {
      await navigator.clipboard.writeText(sharedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  return (
    <div className="shell page swipe-page">
      <div className="swipe-header">
        <div>
          <Link className="back" href="/">
            <ArrowLeft size={17} /> Voltar para a agenda
          </Link>
          <span className="eyebrow">DESCOBERTA RÁPIDA · SWIPE</span>
          <h1>
            Bora ou passa<span className="lime">?</span>
          </h1>
        </div>

        <div className="swipe-mode-tabs" role="tablist" aria-label="Modo de visualização">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'deck'}
            className={view === 'deck' ? 'is-active' : undefined}
            onClick={() => setView('deck')}
          >
            <Flame size={16} aria-hidden="true" /> Explorar ({queue.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'matches'}
            className={view === 'matches' ? 'is-active' : undefined}
            onClick={() => setView('matches')}
          >
            <Heart size={16} aria-hidden="true" /> Meus Matches ({likedEvents.length})
          </button>
        </div>
      </div>

      {error ? (
        <p className="notice" role="alert">
          Não conseguimos carregar os eventos agora. Recarregue a página para tentar novamente.
        </p>
      ) : view === 'deck' ? (
        <>
          <div className="map-filter-strip swipe-filters" role="group" aria-label="Filtrar pilha">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={'map-filter-pill' + (filter === f.key ? ' is-active' : '')}
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
              >
                {f.key === 'covered' && <Umbrella size={14} aria-hidden="true" />}
                <span>{f.label}</span>
              </button>
            ))}
          </div>

          {currentCard ? (
            <div className="swipe-arena">
              <div className="swipe-stack">
                {nextCard && (
                  <div className="swipe-card is-next" aria-hidden="true">
                    <div className="swipe-card-art">
                      {nextCard.cover_url || nextCard.gallery?.[0] ? (
                        <img
                          className="swipe-card-poster"
                          src={nextCard.cover_url || nextCard.gallery?.[0]}
                          alt=""
                        />
                      ) : (
                        <div className="swipe-card-placeholder">
                          <span>tá rolando</span>
                        </div>
                      )}
                    </div>
                    <div className="swipe-card-info">
                      <span className="eyebrow">{nextCard.categories?.name || 'Evento'}</span>
                      <h2>{nextCard.title}</h2>
                    </div>
                  </div>
                )}

                <LazyMotion features={domAnimation} strict>
                  <AnimatePresence mode="popLayout">
                    <SwipeTopCard
                      key={currentCard.id}
                      event={currentCard}
                      nowMs={nowMs}
                      reduceMotion={reduceMotion}
                      onDecision={decide}
                    />
                  </AnimatePresence>
                </LazyMotion>
              </div>

              <div className="swipe-controls" role="group" aria-label="Decidir sobre este evento">
                <button
                  type="button"
                  className="swipe-btn is-undo"
                  disabled={!history.length}
                  onClick={undo}
                  aria-label="Desfazer última escolha"
                  title="Desfazer"
                >
                  <RotateCcw size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="swipe-btn is-pass"
                  onClick={() => decide('pass')}
                  aria-label="Passar este evento"
                  title="Passo"
                >
                  <X size={26} aria-hidden="true" />
                </button>
                <Link
                  href={`/evento/${currentCard.slug}`}
                  className="swipe-btn is-info"
                  aria-label={`Ver página de ${currentCard.title}`}
                  title="Ver detalhes"
                >
                  <ArrowUpRight size={22} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="swipe-btn is-like"
                  onClick={() => decide('like')}
                  aria-label="Salvar este evento nos meus matches"
                  title="Bora!"
                >
                  <Heart size={25} aria-hidden="true" />
                </button>
              </div>

              <p className="swipe-hint">
                Arraste pra direita para salvar em <strong>Meus Matches</strong> ou pra esquerda
                para pular.
              </p>
            </div>
          ) : (
            <div className="empty swipe-empty">
              <Sparkles size={30} />
              <div>
                <h2>Você zerou essa pilha!</h2>
                <p>
                  {likedEvents.length
                    ? `Você escolheu ${likedEvents.length} ${likedEvents.length === 1 ? 'rolê' : 'rolês'}. Bora mandar pra turma ou gerar seus Stories?`
                    : 'Reveja os eventos pulados ou troque o filtro acima.'}
                </p>
                <div className="share-buttons">
                  {likedEvents.length > 0 && (
                    <button
                      type="button"
                      className="button lime-button"
                      onClick={() => setView('matches')}
                    >
                      Ver meus Matches ({likedEvents.length})
                    </button>
                  )}
                  {passedIds.length > 0 && (
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => setPassedIds([])}
                    >
                      Rever os que passei ({passedIds.length})
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <section className="swipe-matches-panel" aria-label="Eventos escolhidos no Swipe">
          {likedEvents.length ? (
            <>
              <div className="swipe-matches-banner">
                <div>
                  <h2>
                    Seus Matches ({likedEvents.length}/20)
                  </h2>
                  <p className="muted">
                    Mande essa seleção no grupo do WhatsApp ou transforme em Stories para o
                    Instagram.
                  </p>
                </div>
                <div className="share-buttons">
                  {sharedUrl && (
                    <>
                      <a
                        className="button lime-button"
                        href={
                          'https://wa.me/?text=' +
                          encodeURIComponent(
                            `Olha os rolês que eu separei em Ipatinga: ${sharedUrl}`,
                          )
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle size={16} aria-hidden="true" /> Mandar no WhatsApp
                      </a>
                      <button
                        type="button"
                        className="button secondary"
                        onClick={() => void copySharedLink()}
                      >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                        {copied ? 'Link copiado!' : 'Copiar link'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => persistLikes([])}
                  >
                    <Trash2 size={16} aria-hidden="true" /> Limpar lista
                  </button>
                </div>
              </div>

              <ShareProgramStories
                key={likedEvents.map((e) => e.id).join(',')}
                events={likedEvents}
                title="Meus matches de rolê"
              />

              <div className="swipe-matches-list">
                {likedEvents.map((ev) => (
                  <article key={ev.id} className="swipe-match-row">
                    {(ev.cover_url || ev.gallery?.[0]) && (
                      <img
                        src={ev.cover_url || ev.gallery?.[0]}
                        alt={ev.title}
                      />
                    )}
                    <div className="swipe-match-copy">
                      <span className="eyebrow">{ev.categories?.name || 'Evento'}</span>
                      <Link href={`/evento/${ev.slug}`}>
                        <strong>{ev.title}</strong>
                      </Link>
                      <small>
                        {displayDate(ev.starts_at, ev.time_tbd)} · {ev.venue_name}
                      </small>
                    </div>
                    <div className="swipe-match-actions">
                      <Link
                        href={`/evento/${ev.slug}`}
                        className="button secondary"
                      >
                        Abrir <ArrowUpRight size={15} />
                      </Link>
                      <button
                        type="button"
                        className="button secondary"
                        aria-label={`Remover ${ev.title}`}
                        onClick={() =>
                          persistLikes(
                            likedIds.filter((id) => id !== ev.id.toLowerCase()),
                          )
                        }
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <div className="empty">
              <Heart size={28} />
              <div>
                <h2>Nenhum Match salvo ainda.</h2>
                <p>Arraste seus rolês favoritos pra direita para montar sua seleção.</p>
                <button
                  type="button"
                  className="button lime-button"
                  onClick={() => setView('deck')}
                >
                  Começar o Swipe
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

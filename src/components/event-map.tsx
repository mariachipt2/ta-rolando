"use client";
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Compass,
  MapPin,
  MessageCircle,
  Navigation,
  Umbrella,
  X,
} from 'lucide-react';
import type { Event } from '@/lib/types';
import { displayDate } from '@/lib/dates';
import { useNow } from '@/lib/use-now';
import { getEventLiveStatus } from '@/lib/event-live-status';
import {
  IPATINGA_CENTER,
  IPATINGA_DARK_MAP_STYLE,
  filterMapEvents,
  googleMapsRouteUrl,
  groupMapPins,
  type MapFilterKind,
  type MapPinGroup,
} from '@/lib/ipatinga-map';
import {
  buildWhatsappInvite,
  buildWhatsappShareUrl,
  eventPublicUrl,
} from '@/lib/whatsapp-invite';
import { EnvironmentBadge } from './environment-badge';
import { LiveStatusBadge } from './live-status-badge';

const FILTER_OPTIONS: { key: MapFilterKind; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'today', label: 'Hoje' },
  { key: 'weekend', label: 'Fim de semana' },
  { key: 'free', label: 'Gratuitos' },
  { key: 'covered', label: 'Cobertos' },
];

export function EventMap({
  events,
  error = false,
}: {
  events: Event[];
  error?: boolean;
}) {
  const nowMs = useNow();
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const reduceMotion = useReducedMotion();

  const [filter, setFilter] = useState<MapFilterKind>('all');
  const [neighborhood, setNeighborhood] = useState('');
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [selectedEventIdx, setSelectedEventIdx] = useState(0);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const neighborhoods = useMemo(() => {
    const base = filterMapEvents(events, now, 'all', '');
    return [
      ...new Set(
        base
          .map((e) => (e.neighborhood || '').trim())
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [events, now]);

  const filtered = useMemo(
    () => filterMapEvents(events, now, filter, neighborhood),
    [events, now, filter, neighborhood],
  );

  const pins = useMemo(() => groupMapPins(filtered), [filtered]);

  const selectedPin: MapPinGroup | null = useMemo(
    () => pins.find((p) => p.id === selectedPinId) || null,
    [pins, selectedPinId],
  );

  const selectedEvent = selectedPin
    ? selectedPin.events[Math.min(selectedEventIdx, selectedPin.events.length - 1)]
    : null;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let instance: maplibregl.Map | null = null;
    try {
      instance = new maplibregl.Map({
        container: containerRef.current,
        style: IPATINGA_DARK_MAP_STYLE,
        center: IPATINGA_CENTER,
        zoom: 12.6,
        attributionControl: { compact: true },
      });
      instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      instance.on('load', () => setMapReady(true));
      instance.on('error', () => {
        // Apenas marca erro se o mapa nem chegou a carregar
        if (!mapRef.current?.loaded()) setMapError(true);
      });
      mapRef.current = instance;
    } catch {
      setMapError(true);
    }

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      instance?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    for (const pin of pins) {
      const hasLive = pin.events.some(
        (ev) => getEventLiveStatus(ev, nowMs)?.kind === 'live',
      );
      const isSelected = pin.id === selectedPinId;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = [
        'map-pin',
        pin.hasCovered ? 'is-covered' : '',
        hasLive ? 'is-live' : '',
        isSelected ? 'is-selected' : '',
      ]
        .filter(Boolean)
        .join(' ');
      el.setAttribute(
        'aria-label',
        `${pin.label} (${pin.events.length} ${pin.events.length === 1 ? 'rolê' : 'rolês'})`,
      );
      el.textContent = pin.events.length > 1 ? String(pin.events.length) : '';
      el.addEventListener('click', (event) => {
        event.stopPropagation();
        setSelectedPinId(pin.id);
        setSelectedEventIdx(0);
        map.flyTo({
          center: [pin.lng, pin.lat],
          zoom: Math.max(map.getZoom(), 14.2),
          duration: reduceMotion ? 0 : 650,
        });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([pin.lng, pin.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [pins, selectedPinId, nowMs, reduceMotion, mapReady]);

  const focusPin = (pin: MapPinGroup, eventIdx = 0) => {
    setSelectedPinId(pin.id);
    setSelectedEventIdx(eventIdx);
    mapRef.current?.flyTo({
      center: [pin.lng, pin.lat],
      zoom: 14.5,
      duration: reduceMotion ? 0 : 650,
    });
  };

  const resetCenter = () => {
    setSelectedPinId(null);
    mapRef.current?.flyTo({
      center: IPATINGA_CENTER,
      zoom: 12.6,
      duration: reduceMotion ? 0 : 600,
    });
  };

  const inviteHref = useMemo(() => {
    if (!selectedEvent) return '';
    const href = typeof window !== 'undefined' ? window.location.href : undefined;
    return buildWhatsappShareUrl(
      buildWhatsappInvite(selectedEvent, eventPublicUrl(selectedEvent.slug, href)),
    );
  }, [selectedEvent]);

  return (
    <div className="shell page map-page">
      <div className="map-page-head">
        <div>
          <Link className="back" href="/">
            <ArrowLeft size={17} /> Voltar para a agenda
          </Link>
          <span className="eyebrow">EXPLORE POR BAIRRO · IPATINGA</span>
          <h1>
            Mapa dos rolês<span className="lime">.</span>
          </h1>
          <p className="muted">
            Toque nos pinos para ver o que tá rolando no Horto, Cidade Nobre, Cariru, Parque
            Ipanema, Centro e outros bairros — já com rota pronta.
          </p>
        </div>
        <button
          type="button"
          className="button secondary map-recenter-btn"
          onClick={resetCenter}
        >
          <Compass size={16} aria-hidden="true" /> Centralizar Ipatinga
        </button>
      </div>

      <div className="map-controls">
        <div className="period-list" role="group" aria-label="Filtrar eventos no mapa">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={filter === opt.key ? 'active' : ''}
              aria-pressed={filter === opt.key}
              onClick={() => {
                setFilter(opt.key);
                setSelectedPinId(null);
              }}
            >
              {opt.key === 'covered' && <Umbrella size={14} aria-hidden="true" />} {opt.label}
            </button>
          ))}
        </div>

        <label className="map-hood-select">
          <span className="sr-only">Filtrar por bairro</span>
          <select
            aria-label="Filtrar por bairro"
            value={neighborhood}
            onChange={(e) => {
              setNeighborhood(e.target.value);
              setSelectedPinId(null);
            }}
          >
            <option value="">Todos os bairros ({neighborhoods.length})</option>
            {neighborhoods.map((hood) => (
              <option key={hood} value={hood}>
                {hood}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p className="notice" role="alert">
          Não conseguimos carregar os eventos agora. Recarregue a página para tentar novamente.
        </p>
      )}

      <div className="map-workspace">
        <aside className="map-sidebar" aria-label="Lista de locais no mapa">
          <div className="map-sidebar-head">
            <strong role="status">
              {filtered.length} {filtered.length === 1 ? 'rolê' : 'rolês'} em {pins.length}{' '}
              {pins.length === 1 ? 'ponto' : 'pontos'}
            </strong>
            <div className="map-legend" aria-hidden="true">
              <span>
                <i className="dot-lime" /> Rolê
              </span>
              <span>
                <i className="dot-covered" /> Coberto
              </span>
            </div>
          </div>

          {pins.length ? (
            <div className="map-sidebar-list">
              {pins.map((pin) => {
                const first = pin.events[0];
                const isSelected = pin.id === selectedPinId;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    className={'map-sidebar-item' + (isSelected ? ' is-selected' : '')}
                    onClick={() => focusPin(pin, 0)}
                  >
                    <div className="map-sidebar-item-top">
                      <span className="eyebrow">
                        <MapPin size={12} aria-hidden="true" /> {pin.neighborhood}
                      </span>
                      {pin.events.length > 1 && (
                        <span className="map-count-pill">{pin.events.length} rolês</span>
                      )}
                    </div>
                    <strong>{pin.events.length === 1 ? first.title : pin.label}</strong>
                    <small>
                      {pin.events.length === 1
                        ? `${displayDate(first.starts_at, first.time_tbd)} · ${first.venue_name}`
                        : `${first.title} e mais ${pin.events.length - 1}`}
                    </small>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="empty">
              <MapPin size={24} />
              <p>Nenhum rolê encontrado com esses filtros.</p>
            </div>
          )}
        </aside>

        <div className="map-canvas-shell">
          <div ref={containerRef} className="map-canvas" />
          {mapError && (
            <div className="map-fallback-notice" role="status">
              <p>
                Não foi possível carregar os blocos do mapa agora, mas você pode explorar todos os
                locais na lista ao lado.
              </p>
            </div>
          )}

          <LazyMotion features={domAnimation} strict>
            <AnimatePresence>
              {selectedPin && selectedEvent && (
                <m.article
                  key={selectedPin.id + ':' + selectedEvent.id}
                  className="map-floating-card"
                  initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: 14 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 360, damping: 28 }
                  }
                >
                  <button
                    type="button"
                    className="map-floating-close"
                    aria-label="Fechar detalhes do local"
                    onClick={() => setSelectedPinId(null)}
                  >
                    <X size={17} aria-hidden="true" />
                  </button>

                  {selectedPin.events.length > 1 && (
                    <div className="map-pin-tabs" role="tablist" aria-label="Eventos neste local">
                      {selectedPin.events.map((ev, idx) => (
                        <button
                          key={ev.id}
                          type="button"
                          role="tab"
                          aria-selected={idx === selectedEventIdx}
                          className={idx === selectedEventIdx ? 'is-active' : undefined}
                          onClick={() => setSelectedEventIdx(idx)}
                        >
                          {idx + 1}. {ev.title}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="map-floating-body">
                    {(selectedEvent.cover_url || selectedEvent.gallery?.[0]) && (
                      <img
                        className="map-floating-thumb"
                        src={selectedEvent.cover_url || selectedEvent.gallery?.[0]}
                        alt={selectedEvent.title}
                      />
                    )}
                    <div className="map-floating-copy">
                      <LiveStatusBadge
                        status={getEventLiveStatus(selectedEvent, nowMs)}
                        compact
                      />
                      <span className="eyebrow">
                        {selectedEvent.categories?.name || 'Evento'} ·{' '}
                        {selectedEvent.is_free
                          ? 'Gratuito'
                          : selectedEvent.price || 'Consulte valores'}
                      </span>
                      <h3>{selectedEvent.title}</h3>
                      <p>
                        <CalendarDays size={14} aria-hidden="true" />{' '}
                        {displayDate(selectedEvent.starts_at, selectedEvent.time_tbd)}
                      </p>
                      <p>
                        <MapPin size={14} aria-hidden="true" /> {selectedEvent.venue_name}
                        {selectedEvent.neighborhood ? ` · ${selectedEvent.neighborhood}` : ''}
                      </p>
                      <EnvironmentBadge value={selectedEvent.environment} compact />
                      {selectedPin.approximate && (
                        <small className="muted">
                          Localização aproximada do bairro — use a rota abaixo para o endereço exato.
                        </small>
                      )}
                    </div>
                  </div>

                  <div className="map-floating-actions">
                    <Link
                      href={'/evento/' + selectedEvent.slug}
                      className="button lime-button"
                    >
                      Ver evento <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                    <a
                      href={googleMapsRouteUrl(selectedEvent)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button secondary"
                    >
                      <Navigation size={15} aria-hidden="true" /> Rota
                    </a>
                    <a
                      href={inviteHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button secondary"
                    >
                      <MessageCircle size={15} aria-hidden="true" /> WhatsApp
                    </a>
                  </div>
                </m.article>
              )}
            </AnimatePresence>
          </LazyMotion>
        </div>
      </div>
    </div>
  );
}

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
  LocateFixed,
  MapPin,
  MessageCircle,
  Moon,
  Navigation,
  Search,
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
  LAYER_COLORS,
  NEARBY_RADIUS_KM,
  createCirclePolygon,
  filterMapEvents,
  formatDistance,
  googleMapsRouteUrl,
  groupMapPins,
  pinsToGeoJson,
  type MapFilterKind,
  type MapLayerTheme,
  type MapPinGroup,
  type UserCoords,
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
  { key: 'now', label: 'Agora' },
  { key: 'tonight', label: 'Hoje à noite' },
  { key: 'weekend', label: 'Fim de semana' },
  { key: 'free', label: 'Gratuitos' },
  { key: 'covered', label: 'Cobertos' },
];

const LAYER_OPTIONS: { key: MapLayerTheme; label: string; color?: string }[] = [
  { key: 'all', label: 'Todas as camadas' },
  { key: 'live', label: 'Ao vivo / Em breve', color: LAYER_COLORS.live },
  { key: 'nightlife', label: 'Shows & Bares', color: LAYER_COLORS.nightlife },
  { key: 'culture', label: 'Cultura & Família', color: LAYER_COLORS.culture },
  { key: 'covered', label: 'Locais cobertos', color: LAYER_COLORS.covered },
];

const EMPTY_FC = { type: 'FeatureCollection' as const, features: [] };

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

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MapFilterKind>('all');
  const [layer, setLayer] = useState<MapLayerTheme>('all');
  const [neighborhood, setNeighborhood] = useState('');
  const [userCoords, setUserCoords] = useState<UserCoords | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [selectedEventIdx, setSelectedEventIdx] = useState(0);
  const [mapReady, setMapReady] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pinsRef = useRef<MapPinGroup[]>([]);

  const neighborhoods = useMemo(() => {
    const base = filterMapEvents(events, now);
    return [
      ...new Set(base.map((e) => (e.neighborhood || '').trim()).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [events, now]);

  const filtered = useMemo(
    () =>
      filterMapEvents(events, now, {
        filter,
        layer,
        neighborhood,
        query,
        nearUser: userCoords,
        radiusKm: NEARBY_RADIUS_KM,
      }),
    [events, now, filter, layer, neighborhood, query, userCoords],
  );

  const pins = useMemo(
    () => groupMapPins(filtered, nowMs, userCoords),
    [filtered, nowMs, userCoords],
  );
  pinsRef.current = pins;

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
        zoom: 12.8,
        attributionControl: { compact: true },
      });
      instance.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
        'top-right',
      );

      instance.on('load', () => {
        if (!instance) return;

        // Camada de raio de 2 km ao redor do usuário
        instance.addSource('nearby-radius', {
          type: 'geojson',
          data: EMPTY_FC,
        });
        instance.addLayer({
          id: 'nearby-radius-fill',
          type: 'fill',
          source: 'nearby-radius',
          paint: {
            'fill-color': '#c4ff4d',
            'fill-opacity': 0.1,
          },
        });
        instance.addLayer({
          id: 'nearby-radius-line',
          type: 'line',
          source: 'nearby-radius',
          paint: {
            'line-color': '#c4ff4d',
            'line-width': 2,
            'line-opacity': 0.55,
            'line-dasharray': [3, 3],
          },
        });

        // Ponto da localização do usuário
        instance.addSource('user-location', {
          type: 'geojson',
          data: EMPTY_FC,
        });
        instance.addLayer({
          id: 'user-location-halo',
          type: 'circle',
          source: 'user-location',
          paint: {
            'circle-radius': 16,
            'circle-color': '#60a5fa',
            'circle-opacity': 0.28,
          },
        });
        instance.addLayer({
          id: 'user-location-dot',
          type: 'circle',
          source: 'user-location',
          paint: {
            'circle-radius': 7,
            'circle-color': '#3b82f6',
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
          },
        });

        // Source GeoJSON com clustering nativo do MapLibre GL JS
        instance.addSource('events-pins', {
          type: 'geojson',
          data: pinsToGeoJson(pinsRef.current),
          cluster: true,
          clusterMaxZoom: 14,
          clusterRadius: 46,
        });

        // Bolhas de clusters
        instance.addLayer({
          id: 'clusters-halo',
          type: 'circle',
          source: 'events-pins',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#c4ff4d',
            'circle-opacity': 0.2,
            'circle-radius': ['step', ['get', 'point_count'], 26, 6, 32, 15, 38],
          },
        });
        instance.addLayer({
          id: 'clusters',
          type: 'circle',
          source: 'events-pins',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#c4ff4d',
            'circle-radius': ['step', ['get', 'point_count'], 18, 6, 22, 15, 26],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#090b11',
          },
        });
        instance.addLayer({
          id: 'cluster-count',
          type: 'symbol',
          source: 'events-pins',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-font': ['Noto Sans Bold'],
            'text-size': 13,
          },
          paint: {
            'text-color': '#090b11',
          },
        });

        // Pinos individuais (coloridos por camada temática)
        instance.addLayer({
          id: 'unclustered-halo',
          type: 'circle',
          source: 'events-pins',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': ['get', 'color'],
            'circle-opacity': ['case', ['==', ['get', 'isLive'], 1], 0.38, 0.22],
            'circle-radius': ['case', ['==', ['get', 'isLive'], 1], 22, 17],
          },
        });
        instance.addLayer({
          id: 'unclustered-point',
          type: 'circle',
          source: 'events-pins',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': ['get', 'color'],
            'circle-radius': ['case', ['>', ['get', 'count'], 1], 13, 10],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#090b11',
          },
        });
        instance.addLayer({
          id: 'unclustered-count',
          type: 'symbol',
          source: 'events-pins',
          filter: ['all', ['!', ['has', 'point_count']], ['>', ['get', 'count'], 1]],
          layout: {
            'text-field': ['get', 'countLabel'],
            'text-font': ['Noto Sans Bold'],
            'text-size': 11,
          },
          paint: {
            'text-color': '#090b11',
          },
        });

        // Clique em cluster -> expande zoom suavemente
        instance.on('click', 'clusters', async (ev) => {
          if (!instance) return;
          const features = instance.queryRenderedFeatures(ev.point, {
            layers: ['clusters'],
          });
          const clusterId = features[0]?.properties?.cluster_id;
          const geom = features[0]?.geometry;
          if (clusterId === undefined || !geom || geom.type !== 'Point') return;
          const source = instance.getSource('events-pins') as maplibregl.GeoJSONSource | undefined;
          if (!source) return;
          try {
            const zoom = await source.getClusterExpansionZoom(clusterId);
            instance.easeTo({
              center: geom.coordinates as [number, number],
              zoom: Math.min(zoom + 0.5, 16),
              duration: reduceMotion ? 0 : 500,
            });
          } catch {}
        });

        // Clique em pino individual -> abre card flutuante
        instance.on('click', 'unclustered-point', (ev) => {
          const feature = ev.features?.[0];
          const pinId = feature?.properties?.pinId;
          const geom = feature?.geometry;
          if (typeof pinId !== 'string') return;
          setSelectedPinId(pinId);
          setSelectedEventIdx(0);
          if (geom && geom.type === 'Point') {
            instance?.easeTo({
              center: geom.coordinates as [number, number],
              zoom: Math.max(instance.getZoom(), 14.4),
              duration: reduceMotion ? 0 : 500,
            });
          }
        });

        for (const layerId of ['clusters', 'unclustered-point']) {
          instance.on('mouseenter', layerId, () => {
            if (instance) instance.getCanvas().style.cursor = 'pointer';
          });
          instance.on('mouseleave', layerId, () => {
            if (instance) instance.getCanvas().style.cursor = '';
          });
        }

        setMapReady(true);
      });

      mapRef.current = instance;
    } catch {}

    return () => {
      instance?.remove();
      mapRef.current = null;
    };
  }, [reduceMotion]);

  // Atualiza os pontos GeoJSON sempre que os filtros ou eventos mudam
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const source = mapRef.current.getSource('events-pins') as
      | maplibregl.GeoJSONSource
      | undefined;
    source?.setData(pinsToGeoJson(pins));
  }, [pins, mapReady]);

  // Atualiza círculo de 2 km e localização do usuário
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const radiusSrc = mapRef.current.getSource('nearby-radius') as
      | maplibregl.GeoJSONSource
      | undefined;
    const userSrc = mapRef.current.getSource('user-location') as
      | maplibregl.GeoJSONSource
      | undefined;
    if (userCoords) {
      radiusSrc?.setData(createCirclePolygon(userCoords, NEARBY_RADIUS_KM));
      userSrc?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Point',
              coordinates: [userCoords.lng, userCoords.lat],
            },
          },
        ],
      });
    } else {
      radiusSrc?.setData(EMPTY_FC);
      userSrc?.setData(EMPTY_FC);
    }
  }, [userCoords, mapReady]);

  const toggleNearby = () => {
    setGeoNotice('');
    if (userCoords) {
      setUserCoords(null);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoNotice('Seu navegador não oferece geolocalização.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: UserCoords = {
          lng: pos.coords.longitude,
          lat: pos.coords.latitude,
        };
        setUserCoords(coords);
        setLocating(false);
        setSelectedPinId(null);
        mapRef.current?.flyTo({
          center: [coords.lng, coords.lat],
          zoom: 13.8,
          duration: reduceMotion ? 0 : 700,
        });
      },
      () => {
        setLocating(false);
        setGeoNotice(
          'Não conseguimos acessar sua localização. Autorize no navegador para filtrar no raio de 2 km.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const focusPin = (pin: MapPinGroup, eventIdx = 0) => {
    setSelectedPinId(pin.id);
    setSelectedEventIdx(eventIdx);
    mapRef.current?.flyTo({
      center: [pin.lng, pin.lat],
      zoom: 15,
      duration: reduceMotion ? 0 : 600,
    });
  };

  const resetCenter = () => {
    setSelectedPinId(null);
    mapRef.current?.flyTo({
      center: userCoords ? [userCoords.lng, userCoords.lat] : IPATINGA_CENTER,
      zoom: userCoords ? 13.8 : 12.8,
      duration: reduceMotion ? 0 : 550,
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
          <span className="eyebrow">MAPA EM TEMPO REAL · IPATINGA</span>
          <h1>
            Encontre seu rolê no mapa<span className="lime">.</span>
          </h1>
        </div>
        <button
          type="button"
          className="button secondary map-recenter-btn"
          onClick={resetCenter}
        >
          <Compass size={16} aria-hidden="true" /> Centralizar
        </button>
      </div>

      {/* Barra de busca moderna estilo Airbnb / Google Maps */}
      <div className="map-search-bar">
        <label className="search map-search-input">
          <Search size={19} aria-hidden="true" />
          <input
            aria-label="Buscar evento, local, bairro ou artista no mapa"
            placeholder="Buscar show, bar, bairro ou artista..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedPinId(null);
            }}
          />
          {query && (
            <button
              type="button"
              className="map-search-clear"
              aria-label="Limpar busca"
              onClick={() => setQuery('')}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </label>

        <button
          type="button"
          className={
            'button ' + (userCoords ? 'lime-button' : 'secondary') + ' map-nearby-btn'
          }
          disabled={locating}
          aria-pressed={!!userCoords}
          onClick={toggleNearby}
        >
          <LocateFixed size={16} aria-hidden="true" />
          {locating
            ? 'Localizando…'
            : userCoords
              ? 'Raio 2 km ativo'
              : 'Perto de mim (2 km)'}
        </button>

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

      {/* Filtros de tempo real + Camadas temáticas */}
      <div className="map-controls">
        <div className="map-filter-strip" role="group" aria-label="Quando ir">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={'map-filter-pill' + (filter === opt.key ? ' is-active' : '')}
              aria-pressed={filter === opt.key}
              onClick={() => {
                setFilter(opt.key);
                setSelectedPinId(null);
              }}
            >
              {opt.key === 'now' && <i className="map-live-pill-dot" aria-hidden="true" />}
              {opt.key === 'tonight' && <Moon size={14} aria-hidden="true" />}
              {opt.key === 'covered' && <Umbrella size={14} aria-hidden="true" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>

        <div className="map-layer-chips" role="group" aria-label="Camadas temáticas do mapa">
          {LAYER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className={'map-layer-chip' + (layer === opt.key ? ' is-active' : '')}
              aria-pressed={layer === opt.key}
              onClick={() => {
                setLayer(opt.key);
                setSelectedPinId(null);
              }}
            >
              {opt.color && (
                <i
                  className="map-layer-dot"
                  style={{ background: opt.color }}
                  aria-hidden="true"
                />
              )}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {geoNotice && (
        <p className="notice" role="status">
          {geoNotice}
        </p>
      )}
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
            {userCoords && <span className="map-count-pill">Raio 2 km</span>}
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
                        <i
                          className="map-layer-dot"
                          style={{ background: pin.color }}
                          aria-hidden="true"
                        />
                        {pin.neighborhood}
                        {pin.distanceKm !== undefined && ` · ${formatDistance(pin.distanceKm)}`}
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
              <p>
                {userCoords
                  ? 'Nenhum rolê encontrado dentro do raio de 2 km com esses filtros.'
                  : 'Nenhum rolê encontrado com esses filtros.'}
              </p>
            </div>
          )}
        </aside>

        <div className="map-canvas-shell">
          <div ref={containerRef} className="map-canvas" />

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
                  <div className="map-floating-head">
                    {selectedPin.events.length > 1 ? (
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
                    ) : (
                      <span className="map-floating-head-label">
                        <MapPin size={13} aria-hidden="true" /> {selectedPin.neighborhood}
                      </span>
                    )}
                    <button
                      type="button"
                      className="map-floating-close"
                      aria-label="Fechar detalhes do local"
                      onClick={() => setSelectedPinId(null)}
                    >
                      <X size={17} aria-hidden="true" />
                    </button>
                  </div>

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
                        {selectedPin.distanceKm !== undefined &&
                          ` · ${formatDistance(selectedPin.distanceKm)}`}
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

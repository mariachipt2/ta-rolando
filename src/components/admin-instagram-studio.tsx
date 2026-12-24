"use client";
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatInTimeZone } from 'date-fns-tz';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import type { Event } from '@/lib/types';
import { TZ, eventTime } from '@/lib/dates';
import { useNow } from '@/lib/use-now';
import { request } from '@/lib/transport';
import { shiftDay, weekendEvents, weekendStart, weekendUrl } from '@/lib/weekend';
import type { ThemeData } from '@/lib/special-theme';
import {
  ART_DIMENSIONS,
  ART_THEMES,
  buildInstagramCaption,
  buildWeekendArtSlides,
  renderWeekendArtSlide,
  resolveActiveStoryTheme,
  type ArtFormat,
  type ArtThemeKey,
  type WeekendDayKey,
} from '@/lib/instagram-studio';
import { InstagramIcon } from './instagram-icon';

type GeneratedArt = {
  id: string;
  label: string;
  url: string;
  filename: string;
  missingPhotos: number;
};

const shortDate = (date: string) =>
  formatInTimeZone(date + 'T12:00:00Z', TZ, 'dd/MM/yyyy');

export function AdminInstagramStudio({ events }: { events: Event[] }) {
  const nowMs = useNow();
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const reduceMotion = useReducedMotion();

  const [start, setStart] = useState(() => weekendStart());
  const [format, setFormat] = useState<ArtFormat>('story');
  const [themeChoice, setThemeChoice] = useState<'auto' | ArtThemeKey>('auto');
  const [activeThemeKey, setActiveThemeKey] = useState<ArtThemeKey>('default');
  const [subtitle, setSubtitle] = useState('Fim de semana em Ipatinga');
  const [days, setDays] = useState<WeekendDayKey[]>(['fri', 'sat', 'sun']);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [arts, setArts] = useState<GeneratedArt[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [copiedCaption, setCopiedCaption] = useState(false);
  const urlsRef = useRef<string[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    let active = true;
    request('/api/admin/special-theme', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as ThemeData;
        if (active && data?.settings) {
          setActiveThemeKey(resolveActiveStoryTheme(data, new Date()));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const resolvedTheme: ArtThemeKey =
    themeChoice === 'auto' ? activeThemeKey : themeChoice;

  const availableWeekendEvents = useMemo(
    () => weekendEvents(events, start, now),
    [events, start, now],
  );

  const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);

  const slides = useMemo(
    () =>
      buildWeekendArtSlides(events, start, now, {
        days,
        excludedIds: excludedSet,
        maxPerCard: 3,
      }),
    [events, start, now, days, excludedSet],
  );

  const end = shiftDay(start, 2);
  const targetLink = useMemo(() => {
    if (typeof window === 'undefined') return `https://tarolandoipatinga.com.br/fim-de-semana?inicio=${start}`;
    return weekendUrl(window.location.href, start);
  }, [start]);

  const caption = useMemo(
    () => buildInstagramCaption(slides, start, targetLink, subtitle || 'Agenda do fim de semana em Ipatinga'),
    [slides, start, targetLink, subtitle],
  );

  const clearArts = () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
    setArts([]);
  };

  const toggleDay = (key: WeekendDayKey) => {
    clearArts();
    setDays((current) =>
      current.includes(key)
        ? current.length > 1
          ? current.filter((item) => item !== key)
          : current
        : [...current, key],
    );
  };

  const toggleEvent = (id: string) => {
    clearArts();
    setExcludedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const generateAll = async () => {
    if (!slides.length || busy) return;
    clearArts();
    setBusy(true);
    setError('');
    try {
      for (let i = 0; i < slides.length; i++) {
        if (!mountedRef.current) return;
        const slide = slides[i];
        setProgress(`Gerando arte ${i + 1} de ${slides.length} (${slide.dayTitle})…`);
        const result = await renderWeekendArtSlide(slide, {
          format,
          themeKey: resolvedTheme,
          subtitle,
          link: targetLink,
          slideIndex: i,
          slideTotal: slides.length,
        });
        if (!mountedRef.current) return;
        const url = URL.createObjectURL(result.blob);
        urlsRef.current.push(url);
        const filename = `ta-rolando-${format}-${slide.date}${slide.partTotal > 1 ? `-p${slide.partIndex}` : ''}-${resolvedTheme}.png`;
        setArts((old) => [
          ...old,
          {
            id: `${slide.id}-${format}-${resolvedTheme}`,
            label: `${slide.dayTitle} · ${slide.dateLabel}${slide.partTotal > 1 ? ` (${slide.partIndex}/${slide.partTotal})` : ''}`,
            url,
            filename,
            missingPhotos: result.missingPhotos,
          },
        ]);
      }
    } catch (failure) {
      if (mountedRef.current) {
        setError(
          failure instanceof Error
            ? failure.message
            : 'Não foi possível gerar as artes agora.',
        );
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
        setProgress('');
      }
    }
  };

  const downloadAll = () => {
    arts.forEach((art, idx) => {
      setTimeout(() => {
        const a = document.createElement('a');
        a.href = art.url;
        a.download = art.filename;
        a.click();
      }, idx * 220);
    });
  };

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      window.prompt('Copie a legenda:', caption);
    }
  };

  return (
    <section className="panel admin-instagram-studio">
      <div className="instagram-studio-top">
        <div>
          <h2>Gerador de artes do fim de semana</h2>
          <p>
            Crie automaticamente cards prontos para o Instagram do Tá Rolando
            com os rolês de sexta, sábado e domingo no visual do tema ativo.
          </p>
        </div>
        <div className="weekend-navigation">
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              clearArts();
              setStart(shiftDay(start, -7));
            }}
          >
            <ChevronLeft size={17} /> Anterior
          </button>
          <strong>
            {shortDate(start)} a {shortDate(end)}
          </strong>
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              clearArts();
              setStart(shiftDay(start, 7));
            }}
          >
            Próximo <ChevronRight size={17} />
          </button>
        </div>
      </div>

      <div className="form-grid instagram-studio-controls">
        <label>
          Formato da arte
          <select
            value={format}
            onChange={(e) => {
              clearArts();
              setFormat(e.target.value as ArtFormat);
            }}
          >
            <option value="story">{ART_DIMENSIONS.story.label}</option>
            <option value="feed">{ART_DIMENSIONS.feed.label}</option>
          </select>
        </label>

        <label>
          Visual / Tema
          <select
            value={themeChoice}
            onChange={(e) => {
              clearArts();
              setThemeChoice(e.target.value as 'auto' | ArtThemeKey);
            }}
          >
            <option value="auto">
              Automático (ativo no site: {ART_THEMES[activeThemeKey].label})
            </option>
            {(Object.keys(ART_THEMES) as ArtThemeKey[]).map((key) => (
              <option key={key} value={key}>
                {ART_THEMES[key].label}
              </option>
            ))}
          </select>
        </label>

        <label className="full">
          Subtítulo da arte
          <input
            value={subtitle}
            maxLength={60}
            placeholder="Ex.: Fim de semana em Ipatinga"
            onChange={(e) => {
              clearArts();
              setSubtitle(e.target.value);
            }}
          />
        </label>
      </div>

      <div className="instagram-studio-days" role="group" aria-label="Dias do fim de semana">
        <span>Dias incluídos:</span>
        {(
          [
            ['fri', 'Sexta'],
            ['sat', 'Sábado'],
            ['sun', 'Domingo'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={
              'button secondary' + (days.includes(key) ? ' selected' : '')
            }
            aria-pressed={days.includes(key)}
            onClick={() => toggleDay(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {availableWeekendEvents.length > 0 ? (
        <details className="instagram-studio-picker">
          <summary>
            Selecionar eventos incluídos ({availableWeekendEvents.length - excludedSet.size} de{' '}
            {availableWeekendEvents.length} marcados · {slides.length}{' '}
            {slides.length === 1 ? 'arte' : 'artes'} previstas)
          </summary>
          <div className="instagram-studio-event-list">
            {availableWeekendEvents.map((event) => {
              const checked = !excludedSet.has(event.id);
              return (
                <label className="check" key={event.id}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleEvent(event.id)}
                  />
                  <span>
                    <strong>{event.title}</strong> · {eventTime(event)} ·{' '}
                    {event.venue_name}
                  </span>
                </label>
              );
            })}
          </div>
        </details>
      ) : (
        <p className="notice">
          Nenhum evento publicado/ativo encontrado para {shortDate(start)} a{' '}
          {shortDate(end)}. Navegue para outro fim de semana ou publique novos
          eventos.
        </p>
      )}

      <div className="share-buttons instagram-studio-actions">
        <button
          type="button"
          className="button lime-button"
          disabled={busy || !slides.length}
          onClick={() => void generateAll()}
        >
          {busy ? (
            <RefreshCw size={17} className="is-spinning" aria-hidden="true" />
          ) : (
            <InstagramIcon />
          )}
          {busy
            ? progress || 'Gerando artes…'
            : arts.length
              ? `Regerar ${slides.length} ${slides.length === 1 ? 'arte' : 'artes'}`
              : `Gerar ${slides.length} ${slides.length === 1 ? 'arte' : 'artes'} (${ART_THEMES[resolvedTheme].label})`}
        </button>

        {arts.length > 1 && (
          <button
            type="button"
            className="button secondary"
            onClick={downloadAll}
          >
            <Download size={17} aria-hidden="true" /> Baixar todas ({arts.length})
          </button>
        )}

        {slides.length > 0 && (
          <button
            type="button"
            className="button secondary"
            onClick={() => void copyCaption()}
          >
            {copiedCaption ? (
              <Check size={17} aria-hidden="true" />
            ) : (
              <Copy size={17} aria-hidden="true" />
            )}
            {copiedCaption
              ? 'Legenda copiada!'
              : 'Copiar legenda pro Instagram'}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}

      {arts.length > 0 && (
        <LazyMotion features={domAnimation} strict>
          <div className="instagram-studio-grid">
            {arts.map((art, index) => (
              <m.article
                key={art.id}
                className="instagram-studio-card"
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.22, delay: index * 0.04 }
                }
              >
                <div className="instagram-studio-card-head">
                  <strong>{art.label}</strong>
                  <span>
                    <Sparkles size={13} aria-hidden="true" />{' '}
                    {ART_DIMENSIONS[format].width}×{ART_DIMENSIONS[format].height}
                  </span>
                </div>
                <img
                  src={art.url}
                  alt={`Arte ${art.label} do Tá Rolando`}
                  className={format === 'feed' ? 'is-feed' : 'is-story'}
                />
                {art.missingPhotos > 0 && (
                  <small className="muted">
                    {art.missingPhotos === 1
                      ? '1 cartaz sem imagem pública; dados mantidos.'
                      : `${art.missingPhotos} cartazes sem imagem pública; dados mantidos.`}
                  </small>
                )}
                <a
                  className="button lime-button"
                  href={art.url}
                  download={art.filename}
                >
                  <Download size={16} aria-hidden="true" /> Baixar PNG
                </a>
              </m.article>
            ))}
          </div>
        </LazyMotion>
      )}
    </section>
  );
}

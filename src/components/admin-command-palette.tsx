"use client";
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';
import {
  Search,
  Plus,
  CalendarDays,
  CloudRain,
  Images,
  Sparkles,
  ClipboardCheck,
  Inbox,
  Flag,
  Users,
  MapPin,
  ChartNoAxesCombined,
  Trash2,
  FilePenLine,
  ArrowUpRight,
  X,
} from 'lucide-react';
import type { Event } from '@/lib/types';
import { displayDate } from '@/lib/dates';

interface PaletteItem {
  id: string;
  group: 'Ações rápidas' | 'Seções' | 'Eventos';
  title: string;
  subtitle: string;
  keywords: string;
  icon: typeof Search;
  run: () => void;
}

const norm = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function AdminCommandPalette({
  events,
  onSelectTab,
  onNewEvent,
  onEditEvent,
}: {
  events: Event[];
  onSelectTab: (tab: string) => void;
  onNewEvent: () => void;
  onEditEvent: (event: Event) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      } else if (event.key === 'Escape' && open) {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const base: PaletteItem[] = [
      {
        id: 'act-new',
        group: 'Ações rápidas',
        title: 'Novo evento',
        subtitle: 'Abrir formulário de cadastro agora',
        keywords: 'novo criar cadastrar evento',
        icon: Plus,
        run: () => onNewEvent(),
      },
      {
        id: 'act-discovery',
        group: 'Ações rápidas',
        title: 'Buscar eventos (5 sites)',
        subtitle: 'Socialyte, Sympla, Eventbrite, Pystta e Lhever',
        keywords: 'buscar procurar discovery sympla eventbrite socialyte pystta lhever',
        icon: Search,
        run: () => onSelectTab('discovery'),
      },
      {
        id: 'act-instagram',
        group: 'Ações rápidas',
        title: 'Artes para Instagram',
        subtitle: 'Gerar Stories 1080×1920 e Feed do fim de semana',
        keywords: 'instagram stories feed artes png gerador',
        icon: Images,
        run: () => onSelectTab('instagram'),
      },
      {
        id: 'act-rain',
        group: 'Ações rápidas',
        title: 'Alerta de chuva',
        subtitle: 'Parametrizar modo chuva / dia de sol / desativado',
        keywords: 'chuva clima sol cobertos alerta open meteo',
        icon: CloudRain,
        run: () => onSelectTab('rain'),
      },
      {
        id: 'sec-events',
        group: 'Seções',
        title: 'Eventos',
        subtitle: 'Lista principal de eventos',
        keywords: 'eventos lista agenda',
        icon: CalendarDays,
        run: () => onSelectTab('events'),
      },
      {
        id: 'sec-drafts',
        group: 'Seções',
        title: 'Rascunhos',
        subtitle: 'Cadastros ainda não publicados',
        keywords: 'rascunhos drafts openbot',
        icon: FilePenLine,
        run: () => onSelectTab('drafts'),
      },
      {
        id: 'sec-pending',
        group: 'Seções',
        title: 'Pendências',
        subtitle: 'Eventos com dados faltando',
        keywords: 'pendencias revisar',
        icon: ClipboardCheck,
        run: () => onSelectTab('pending'),
      },
      {
        id: 'sec-submissions',
        group: 'Seções',
        title: 'Sugestões da comunidade',
        subtitle: 'Eventos enviados pelo público',
        keywords: 'sugestoes comunidade enviaram',
        icon: Inbox,
        run: () => onSelectTab('submissions'),
      },
      {
        id: 'sec-reports',
        group: 'Seções',
        title: 'Problemas reportados',
        subtitle: 'Avisos enviados pelos visitantes',
        keywords: 'problemas denuncias reports',
        icon: Flag,
        run: () => onSelectTab('reports'),
      },
      {
        id: 'sec-organizers',
        group: 'Seções',
        title: 'Organizadores',
        subtitle: 'Editar ou excluir perfis de organizadores',
        keywords: 'organizadores excluir apagar produtora',
        icon: Users,
        run: () => onSelectTab('organizers'),
      },
      {
        id: 'sec-venues',
        group: 'Seções',
        title: 'Locais',
        subtitle: 'Bares, teatros, endereços e ambiente coberto/aberto',
        keywords: 'locais casas bares lugares coberto',
        icon: MapPin,
        run: () => onSelectTab('venues'),
      },
      {
        id: 'sec-theme',
        group: 'Seções',
        title: 'Tema especial',
        subtitle: 'GTA, Santinhas, Natal e temas sazonais',
        keywords: 'tema especial gta santinhas natal aparencia',
        icon: Sparkles,
        run: () => onSelectTab('theme'),
      },
      {
        id: 'sec-stats',
        group: 'Seções',
        title: 'Estatísticas',
        subtitle: 'Visualizações, cliques e interesse do público',
        keywords: 'estatisticas metricas acessos cliques',
        icon: ChartNoAxesCombined,
        run: () => onSelectTab('stats'),
      },
      {
        id: 'sec-trash',
        group: 'Seções',
        title: 'Lixeira',
        subtitle: 'Restaurar eventos removidos',
        keywords: 'lixeira apagados excluidos',
        icon: Trash2,
        run: () => onSelectTab('trash'),
      },
    ];

    const eventItems: PaletteItem[] = events
      .filter((event) => !event.deleted_at)
      .slice(0, 120)
      .map((event) => ({
        id: `ev-${event.id}`,
        group: 'Eventos',
        title: event.title,
        subtitle: `${displayDate(event.starts_at, event.time_tbd)} · ${event.venue_name || 'Sem local'} · ${event.status === 'draft' ? 'Rascunho' : event.status === 'published' ? 'Publicado' : event.status}`,
        keywords: `${event.title} ${event.venue_name || ''} ${event.neighborhood || ''} ${event.organizer || ''}`,
        icon: CalendarDays,
        run: () => onEditEvent(event),
      }));

    return [...base, ...eventItems];
  }, [events, onEditEvent, onNewEvent, onSelectTab]);

  const filtered = useMemo(() => {
    const needle = norm(query);
    if (!needle) return allItems.slice(0, 10);
    return allItems
      .filter(
        (item) =>
          norm(item.title).includes(needle) ||
          norm(item.subtitle).includes(needle) ||
          norm(item.keywords).includes(needle),
      )
      .slice(0, 14);
  }, [allItems, query]);

  const clampedIndex = Math.min(activeIndex, Math.max(0, filtered.length - 1));

  const execute = (item: PaletteItem | undefined) => {
    if (!item) return;
    setOpen(false);
    item.run();
  };

  return (
    <>
      <button
        type="button"
        className="button secondary admin-cmd-trigger"
        onClick={() => setOpen(true)}
        aria-label="Abrir busca global (Ctrl+K)"
      >
        <Search size={16} aria-hidden="true" />
        <span>Busca rápida</span>
        <kbd>Ctrl K</kbd>
      </button>

      <LazyMotion features={domAnimation} strict>
        <AnimatePresence>
          {open && (
            <m.div
              className="admin-cmd-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label="Busca global do painel administrativo"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.14 }}
              onClick={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <m.div
                className="admin-cmd-modal"
                initial={reduceMotion ? false : { opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 400, damping: 32 }
                }
              >
                <div className="admin-cmd-input-row">
                  <Search size={19} aria-hidden="true" />
                  <input
                    ref={inputRef}
                    value={query}
                    placeholder="Ir para aba, ação ou buscar evento…"
                    aria-label="Pesquisar no painel administrativo"
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setActiveIndex(0);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        setActiveIndex((i) => (i + 1) % Math.max(1, filtered.length));
                      } else if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        setActiveIndex((i) =>
                          (i - 1 + Math.max(1, filtered.length)) %
                          Math.max(1, filtered.length),
                        );
                      } else if (event.key === 'Enter') {
                        event.preventDefault();
                        execute(filtered[clampedIndex]);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="admin-cmd-close"
                    aria-label="Fechar busca global"
                    onClick={() => setOpen(false)}
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>

                <div className="admin-cmd-list" role="listbox">
                  {filtered.length ? (
                    filtered.map((item, idx) => {
                      const Icon = item.icon;
                      const selected = idx === clampedIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          className={'admin-cmd-item' + (selected ? ' is-selected' : '')}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => execute(item)}
                        >
                          <span className="admin-cmd-icon" aria-hidden="true">
                            <Icon size={17} />
                          </span>
                          <span className="admin-cmd-copy">
                            <strong>{item.title}</strong>
                            <small>{item.subtitle}</small>
                          </span>
                          <span className="admin-cmd-tag">{item.group}</span>
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </button>
                      );
                    })
                  ) : (
                    <p className="admin-cmd-empty">
                      Nenhum resultado para “{query}”. Tente outro termo.
                    </p>
                  )}
                </div>

                <div className="admin-cmd-footer">
                  <span>↑↓ navegar · Enter abrir · Esc fechar</span>
                </div>
              </m.div>
            </m.div>
          )}
        </AnimatePresence>
      </LazyMotion>
    </>
  );
}

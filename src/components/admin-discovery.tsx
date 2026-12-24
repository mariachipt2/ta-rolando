"use client";
import { AdminOpenBotSearch } from "./admin-openbot-search";
import { discoveryDraft } from '@/lib/discovery-draft';
import { DiscoveryPoster } from './discovery-poster';
import { useEffect, useState } from 'react';
import type { Event, Category } from '@/lib/types';
import { request } from '@/lib/transport';
import { displayDate } from '@/lib/dates';
import { savedTime } from './save-confirmation';
import {
  DISCOVERY_SOURCES,
  discoveryDuplicate,
  type DiscoveryQuerySource,
  type DiscoverySource,
  type DiscoveredEvent,
} from '../../supabase/functions/_shared/discovery';
import {
  discoveryKey,
  discoveryState,
  type DiscoveryMark,
  type DiscoveryStatus,
} from '@/lib/discovery-marks';

let cachedSearch: {
  items: DiscoveredEvent[];
  searched_at: string;
  coverage: string;
  source: DiscoveryQuerySource;
  warnings: string[];
  cached?: boolean;
} | null = null;

export function discoveryHasResults() {
  return cachedSearch !== null;
}

const sourceLabel = (id: DiscoveryQuerySource) =>
  id === 'all' ? 'Todas as fontes' : DISCOVERY_SOURCES[id].label;

export function AdminDiscovery({
  events,
  categories,
  onReview,
  onMarked,
  active = true,
}: {
  active?: boolean;
  events: Event[];
  categories: Category[];
  onReview: (event: Partial<Event>) => void;
  onMarked?: (at: string) => void;
}) {
  const [items, setItems] = useState<DiscoveredEvent[]>(() => cachedSearch?.items || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(() => cachedSearch?.searched_at || '');
  const [coverage, setCoverage] = useState(() => cachedSearch?.coverage || '');
  const [source, setSource] = useState<DiscoveryQuerySource>(() => cachedSearch?.source || 'all');
  const [resultSource, setResultSource] = useState<DiscoveryQuerySource>(
    () => cachedSearch?.source || 'socialyte',
  );
  const [sourceFilter, setSourceFilter] = useState<'all' | DiscoverySource>('all');
  const [warnings, setWarnings] = useState<string[]>(() => cachedSearch?.warnings || []);
  const [cached, setCached] = useState(() => cachedSearch?.cached || false);
  const [choice, setChoice] = useState<Record<string, { category: string; entry: string }>>({});
  const [marks, setMarks] = useState<DiscoveryMark[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [markError, setMarkError] = useState('');
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [filter, setFilter] = useState<DiscoveryStatus | 'all'>('pending');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let mounted = true;
    setLoaded(false);
    setMarkError('');
    request('/api/admin/discovery-marks')
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        if (mounted) {
          setMarks(d.marks);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setMarkError(
            'Não foi possível carregar as marcações do Supabase. Recarregue para conferir o que já foi analisado.',
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [reload]);

  async function runSearch(targetSource: DiscoveryQuerySource) {
    setSource(targetSource);
    setBusy(true);
    setError('');
    try {
      const r = await request('/api/admin/discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: targetSource }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || 'Não foi possível consultar.');
      const resolved: DiscoveryQuerySource = d.source_id || targetSource;
      cachedSearch = {
        items: d.items,
        searched_at: d.searched_at,
        coverage: d.coverage,
        source: resolved,
        warnings: d.warnings || [],
        cached: !!d.cached,
      };
      setResultSource(resolved);
      setSourceFilter('all');
      setWarnings(d.warnings || []);
      setCached(!!d.cached);
      setItems(d.items);
      setSearched(d.searched_at);
      setCoverage(d.coverage);
      setChoice({});
      setFilter('pending');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha na busca.');
    } finally {
      setBusy(false);
    }
  }

  async function mark(item: DiscoveredEvent, status: DiscoveryStatus) {
    setSaving(true);
    setError('');
    try {
      const r = await request('/api/admin/discovery-marks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source_url: item.source_url,
          starts_at: item.starts_at,
          status,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d.saved_at || !d.mark) {
        throw Error(d.error || 'Não recebemos a confirmação da marcação.');
      }
      setMarks((old) => [
        ...old.filter((m) => discoveryKey(m) !== discoveryKey(item)),
        d.mark,
      ]);
      setReceipt(d.saved_at);
      onMarked?.(d.saved_at);
    } catch {
      setError('Não foi possível salvar a marcação.');
    } finally {
      setSaving(false);
    }
  }

  function review(item: DiscoveredEvent) {
    const selected = choice[discoveryKey(item)];
    if (!selected?.category || !(selected.entry || item.is_free !== null)) return;
    onReview(discoveryDraft(item, selected.category, selected.entry, searched));
  }

  const rows = items.map((item) => {
    const duplicate = discoveryDuplicate(item, events);
    return {
      item,
      duplicate,
      state: discoveryState(item, marks, !!duplicate),
    };
  });

  const presentSources = [
    ...new Set(
      rows
        .map((r) => r.item.source)
        .filter((s): s is DiscoverySource => !!s && s in DISCOVERY_SOURCES),
    ),
  ];

  const shown = rows.filter(
    (row) =>
      (filter === 'all' || row.state === filter) &&
      (sourceFilter === 'all' || row.item.source === sourceFilter),
  );

  return (
    <section className="discovery-panel">
      <h2>Buscar eventos de Ipatinga</h2>
      <p>
        Consulte <strong>Socialyte, Sympla, Eventbrite, Pystta e Lhever</strong> de uma vez
        ou escolha um site específico para revisar e cadastrar. Nada é publicado até você salvar.
      </p>
      <p className="muted">
        Cobertura parcial das agendas consultadas. Quando a fonte informa um cartaz, ele aparece na
        busca e já preenche a capa ao revisar.
      </p>

      <div className="discovery-source-controls">
        <label>
          Fonte dos eventos
          <select
            value={source}
            disabled={busy}
            onChange={(e) => setSource(e.target.value as DiscoveryQuerySource)}
          >
            <option value="all">Todas as fontes (5 sites)</option>
            {Object.entries(DISCOVERY_SOURCES).map(([id, entry]) => (
              <option key={id} value={id}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="button lime-button"
          disabled={busy}
          onClick={() => void runSearch(source)}
        >
          {busy
            ? 'Buscando eventos…'
            : source === 'all'
              ? 'Buscar em todas as fontes'
              : `Buscar em ${sourceLabel(source)}`}
        </button>
        {source !== 'all' && (
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => void runSearch('all')}
          >
            Buscar em todas
          </button>
        )}
      </div>

      {source !== 'all' && (
        <AdminOpenBotSearch
          key={source}
          active={active}
          source={source}
          onResult={(d) => {
            cachedSearch = { ...d, source: d.source_id };
            setResultSource(d.source_id);
            setSourceFilter('all');
            setWarnings(d.warnings || []);
            setCached(false);
            setItems(d.items);
            setSearched(d.searched_at);
            setCoverage(d.coverage);
            setChoice({});
            setFilter('pending');
          }}
        />
      )}

      {busy && (
        <p role="status">
          Lendo a lista e os detalhes em {sourceLabel(source)}… A consulta pode levar até um minuto.
        </p>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {markError && (
        <p role="alert" className="notice">
          {markError}{' '}
          <button className="button secondary" onClick={() => setReload((n) => n + 1)}>
            Recarregar marcações
          </button>
        </p>
      )}
      {!loaded && !markError && <p role="status">Carregando marcações salvas…</p>}
      {receipt && (
        <p role="status">Marcação salva no Supabase em {savedTime(receipt)} · Brasília.</p>
      )}

      {searched && (
        <>
          <p role="status">
            {sourceLabel(resultSource)} · Consulta realizada em {savedTime(searched)} ·{' '}
            {items.length} resultados. Este horário é da consulta, não de salvamento.
          </p>
          <p className="muted">
            {coverage}
            {cached && ' Dados reaproveitados da última consulta (cache).'}
          </p>
          {warnings.map((w) => (
            <p className="notice" role="status" key={w}>
              {w}
            </p>
          ))}
          {loaded && (
            <>
              <div className="period-list" role="group" aria-label="Situação dos resultados">
                {(
                  [
                    ['pending', 'Pendentes'],
                    ['added', 'Já adicionados'],
                    ['ignored', 'Ignorados'],
                    ['all', 'Todos'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    aria-pressed={filter === value}
                    className={filter === value ? 'active' : ''}
                    onClick={() => setFilter(value)}
                  >
                    {label} (
                    {value === 'all'
                      ? rows.length
                      : rows.filter((r) => r.state === value).length}
                    )
                  </button>
                ))}
              </div>
              {presentSources.length > 1 && (
                <div className="period-list" role="group" aria-label="Filtrar por fonte">
                  <button
                    aria-pressed={sourceFilter === 'all'}
                    className={sourceFilter === 'all' ? 'active' : ''}
                    onClick={() => setSourceFilter('all')}
                  >
                    Todas as fontes ({rows.length})
                  </button>
                  {presentSources.map((src) => (
                    <button
                      key={src}
                      aria-pressed={sourceFilter === src}
                      className={sourceFilter === src ? 'active' : ''}
                      onClick={() => setSourceFilter(src)}
                    >
                      {DISCOVERY_SOURCES[src].label} (
                      {rows.filter((r) => r.item.source === src).length})
                    </button>
                  ))}
                </div>
              )}
              <p className="muted">
                As marcações ficam salvas no Supabase. “Já adicionado” apenas marca o resultado; não
                cria um evento. Cadastros existentes são reconhecidos automaticamente, inclusive
                rascunhos.
              </p>
              {!shown.length && (
                <div className="empty">
                  Nenhum resultado nesta seleção. Veja as outras abas ou faça uma nova busca.
                </div>
              )}
            </>
          )}
        </>
      )}

      <div className="discovery-results">
        {loaded &&
          shown.map(({ item, duplicate, state }) => {
            const key = discoveryKey(item);
            const manual = marks.find((m) => discoveryKey(m) === key);
            const selected = choice[key] || { category: '', entry: '' };
            const update = (field: 'category' | 'entry', value: string) =>
              setChoice((old) => ({ ...old, [key]: { ...selected, [field]: value } }));
            const itemSource: DiscoverySource =
              item.source || (resultSource === 'all' ? 'socialyte' : resultSource);

            return (
              <article className="discovery-result" key={key}>
                <div className="discovery-result-heading">
                  <span className="eyebrow">
                    {DISCOVERY_SOURCES[itemSource].label.toUpperCase()} · IPATINGA
                  </span>
                  <strong className={'discovery-badge ' + state}>
                    {state === 'ignored'
                      ? 'Ignorado'
                      : state === 'added'
                        ? duplicate
                          ? 'Já cadastrado' + (duplicate.status === 'draft' ? ' · rascunho' : '')
                          : 'Já adicionado · marcado'
                        : 'Pendente'}
                  </strong>
                </div>
                <h3>{item.title}</h3>
                <DiscoveryPoster key={item.image_url} url={item.image_url} title={item.title} />
                <p>
                  {displayDate(item.starts_at)} · {item.venue_name || 'Local não informado'}
                </p>
                <p>{item.address || 'Endereço não informado na fonte.'}</p>
                <p>
                  {item.is_free === null
                    ? 'Entrada: confirmar se é pago ou gratuito'
                    : item.is_free
                      ? 'Entrada gratuita'
                      : item.price || 'Evento pago; valor não informado'}
                </p>
                <a href={item.source_url} target="_blank" rel="noopener noreferrer">
                  Conferir em {DISCOVERY_SOURCES[itemSource].label} ↗
                </a>
                {item.image_url && (
                  <>
                    {' '}
                    ·{' '}
                    <a href={item.image_url} target="_blank" rel="noopener noreferrer">
                      Ver cartaz na fonte ↗
                    </a>
                  </>
                )}
                <div className="discovery-mark-actions">
                  {state !== 'added' && (
                    <button
                      className="button secondary"
                      disabled={saving}
                      onClick={() => void mark(item, 'added')}
                    >
                      Marcar já adicionado
                    </button>
                  )}
                  {state !== 'ignored' && (
                    <button
                      className="button secondary"
                      disabled={saving}
                      onClick={() => void mark(item, 'ignored')}
                    >
                      Ignorar
                    </button>
                  )}
                  {manual && manual.status !== 'pending' && (
                    <button
                      className="button secondary"
                      disabled={saving}
                      onClick={() => void mark(item, 'pending')}
                    >
                      Desfazer marcação
                    </button>
                  )}
                </div>
                {manual && manual.status !== 'pending' && (
                  <small className="muted">
                    Marcação salva em {savedTime(manual.updated_at)} · Brasília.
                  </small>
                )}
                {duplicate ? (
                  <div className="notice">
                    <p>
                      {duplicate.status === 'draft'
                        ? 'Já salvo como rascunho: '
                        : 'Possível duplicado: '}
                      {duplicate.title}
                      {duplicate.deleted_at ? ' (na lixeira)' : ''}.
                    </p>
                    {duplicate.deleted_at ? (
                      <p>Abra a aba Lixeira para restaurar este cadastro.</p>
                    ) : (
                      <button
                        className="button secondary"
                        onClick={() => onReview(duplicate)}
                      >
                        {duplicate.status === 'draft'
                          ? 'Editar rascunho'
                          : 'Abrir cadastro existente'}
                      </button>
                    )}
                  </div>
                ) : state === 'pending' ? (
                  <>
                    <p className="muted">
                      Para revisar: {item.missing.join(' · ')}. Confira também início e encerramento
                      na fonte.
                    </p>
                    <div className="discovery-fields">
                      <label>
                        Categoria para este evento
                        <select
                          value={selected.category}
                          onChange={(e) => update('category', e.target.value)}
                        >
                          <option value="">Selecione a categoria</option>
                          {categories
                            .filter((c) => c.active)
                            .map((c) => (
                              <option value={c.id} key={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      {item.is_free === null && (
                        <label>
                          Entrada (confira na fonte)
                          <select
                            value={selected.entry}
                            onChange={(e) => update('entry', e.target.value)}
                          >
                            <option value="">Selecione após conferir</option>
                            <option value="free">Gratuito</option>
                            <option value="paid">Pago</option>
                          </select>
                        </label>
                      )}
                    </div>
                    <button
                      className="button secondary"
                      disabled={!selected.category || (item.is_free === null && !selected.entry)}
                      onClick={() => review(item)}
                    >
                      Revisar e cadastrar
                    </button>
                  </>
                ) : (
                  <p className="muted">
                    Desfaça a marcação para voltar a revisar este resultado.
                  </p>
                )}
              </article>
            );
          })}
      </div>
    </section>
  );
}

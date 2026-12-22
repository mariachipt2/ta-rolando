"use client";
import { useEffect, useState } from 'react';
import { request } from '@/lib/transport';
import {
  initialRainAlertSettings,
  rainAlertSettingsSchema,
  type RainAlertMode,
  type RainAlertSettings,
  type RainAlertSummary,
} from '@/lib/rain-alert';
import { SaveConfirmation } from './save-confirmation';
import { RainAlertBannerView } from './rain-alert-banner';

const modeDescriptions: Record<RainAlertMode, string> = {
  auto: 'Abre automaticamente apenas quando a previsão de Ipatinga atingir os critérios de chuva definidos abaixo.',
  always: 'Fica sempre visível — mostra o aviso azul quando há previsão de chuva e um aviso discreto de tempo firme em dias de sol.',
  off: 'Fica oculto em todo o site, mesmo em dias com previsão de chuva.',
};

const rainPreview: RainAlertSummary = {
  kind: 'rain',
  weekendStart: '2026-12-25',
  rainyDays: [],
  maxProbability: 75,
  maxPrecipitationMm: 6.4,
  headline: 'Previsão de chuva no sábado e no domingo',
  detail: 'Até 75% de chance em Ipatinga',
  targetHref: '/cobertos?periodo=weekend',
};

const sunPreview: RainAlertSummary = {
  kind: 'sun',
  weekendStart: '2026-12-25',
  rainyDays: [],
  maxProbability: 15,
  maxPrecipitationMm: 0,
  headline: 'Tempo firme neste fim de semana',
  detail: 'Chance de chuva até 15% em Ipatinga · plano B sempre à mão',
  targetHref: '/cobertos?periodo=weekend',
};

export function AdminRainAlert({
  onSaved,
  onDirtyChange,
}: {
  onSaved: (at: string) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [settings, setSettings] = useState<RainAlertSettings>(
    initialRainAlertSettings,
  );
  const [saved, setSaved] = useState<RainAlertSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const dirty = !!saved && JSON.stringify(settings) !== JSON.stringify(saved);

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    let active = true;
    setError('');
    request('/api/admin/rain-alert', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        const parsed = rainAlertSettingsSchema.safeParse(data.settings);
        if (!response.ok || !parsed.success) {
          throw Error(
            data.error ||
              'Não foi possível carregar a configuração do alerta de chuva. Confira se a migration 030_rain_alert.sql já foi aplicada no Supabase.',
          );
        }
        if (active) {
          setSettings(parsed.data);
          setSaved(parsed.data);
        }
      })
      .catch((failure) => {
        if (active) {
          setError(
            failure instanceof Error
              ? failure.message
              : 'Falha ao carregar configuração.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);

  function change<K extends keyof RainAlertSettings>(
    key: K,
    value: RainAlertSettings[K],
  ) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function save(value: RainAlertSettings) {
    const parsed = rainAlertSettingsSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues.map((issue) => issue.message).join(' '));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await request('/api/admin/rain-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const data = await response.json();
      if (!response.ok) {
        throw Error(
          data.error || 'Não foi possível salvar a configuração do alerta.',
        );
      }
      const savedParsed = rainAlertSettingsSchema.safeParse(data.settings);
      if (
        !data.saved_at ||
        !Number.isFinite(Date.parse(data.saved_at)) ||
        !savedParsed.success
      ) {
        throw Error(
          'O Supabase não confirmou o salvamento. Recarregue os dados para conferir.',
        );
      }
      setSettings(savedParsed.data);
      setSaved(savedParsed.data);
      onSaved(data.saved_at);
      window.dispatchEvent(new Event('tr:rain-alert-refresh'));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Falha ao salvar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel admin-rain-alert">
      <h2>Alerta de chuva → Rolês cobertos</h2>
      <p>
        Parametrize quando o aviso de clima de Ipatinga (Open-Meteo) deve
        aparecer e apontar para a página de locais cobertos.
      </p>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {!saved ? (
        <>
          {!error && <p role="status">Carregando configuração salva…</p>}
          <button
            className="button secondary"
            disabled={!error}
            onClick={() => setAttempt((value) => value + 1)}
          >
            Tentar novamente
          </button>
        </>
      ) : (
        <>
          <SaveConfirmation at={saved.updated_at} dirty={dirty} busy={busy} />
          <p className="notice">{modeDescriptions[settings.mode]}</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void save(settings);
            }}
          >
            <fieldset disabled={busy} className="theme-settings-fields">
              <div className="form-grid">
                <label className="full">
                  Quando exibir o alerta
                  <select
                    value={settings.mode}
                    onChange={(event) =>
                      change('mode', event.target.value as RainAlertMode)
                    }
                  >
                    <option value="auto">
                      Automático (somente quando houver previsão de chuva)
                    </option>
                    <option value="always">
                      Sempre visível (inclusive em dias de sol)
                    </option>
                    <option value="off">Desativado (não exibir no site)</option>
                  </select>
                </label>

                <label>
                  Probabilidade mínima de chuva (%)
                  <input
                    type="number"
                    min={10}
                    max={100}
                    step={5}
                    value={settings.min_probability}
                    onChange={(event) =>
                      change(
                        'min_probability',
                        Number(event.target.value || 50),
                      )
                    }
                  />
                  <small>
                    No modo automático, abre a partir deste percentual (padrão:
                    50%).
                  </small>
                </label>

                <label>
                  Volume mínimo de chuva (mm)
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={settings.min_precipitation_mm}
                    onChange={(event) =>
                      change(
                        'min_precipitation_mm',
                        Number(event.target.value || 0),
                      )
                    }
                  />
                  <small>
                    Também abre se o acumulado previsto atingir este volume
                    (padrão: 2 mm).
                  </small>
                </label>

                <label className="check full">
                  <input
                    type="checkbox"
                    checked={settings.show_on_home}
                    onChange={(event) =>
                      change('show_on_home', event.target.checked)
                    }
                  />
                  Mostrar na página inicial (e na prévia)
                </label>

                <label className="check full">
                  <input
                    type="checkbox"
                    checked={settings.show_on_weekend}
                    onChange={(event) =>
                      change('show_on_weekend', event.target.checked)
                    }
                  />
                  Mostrar na página de fim de semana
                </label>
              </div>

              <div className="share-buttons">
                <button className="button lime-button" disabled={!dirty}>
                  {busy ? 'Aguardando confirmação…' : 'Salvar configuração'}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={saved.mode === 'off'}
                  onClick={() => void save({ ...saved, mode: 'off' })}
                >
                  Desativar agora
                </button>
              </div>
            </fieldset>
          </form>

          <div className="rain-alert-admin-previews">
            <h3>Prévia dos banners</h3>
            <RainAlertBannerView alert={rainPreview} coveredCount={6} />
            <RainAlertBannerView alert={sunPreview} coveredCount={6} />
          </div>
        </>
      )}
    </section>
  );
}

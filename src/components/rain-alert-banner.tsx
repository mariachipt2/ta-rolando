"use client";
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CloudRain, Sun, X } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';
import type { Event } from '@/lib/types';
import { coveredEvents } from '@/lib/covered-events';
import { weekendEvents } from '@/lib/weekend';
import { request } from '@/lib/transport';
import { useNow } from '@/lib/use-now';
import {
  evaluateWeekendRainAlert,
  fetchIpatingaForecast,
  initialRainAlertSettings,
  rainAlertSettingsSchema,
  type DailyForecast,
  type RainAlertSettings,
  type RainAlertSummary,
} from '@/lib/rain-alert';

const DISMISS_PREFIX = 'tr:rain-alert-dismissed:';

export function RainAlertBannerView({
  alert,
  coveredCount = 0,
  className,
  onDismiss,
}: {
  alert: RainAlertSummary;
  coveredCount?: number;
  className?: string;
  onDismiss?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const sunny = alert.kind === 'sun';
  const classes = [
    'rain-alert-banner',
    sunny ? 'is-sunny' : '',
    className || '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <LazyMotion features={domAnimation} strict>
      <m.aside
        className={classes}
        role="status"
        aria-live="polite"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
        }
      >
        <span className="rain-alert-icon" aria-hidden="true">
          {sunny ? <Sun size={20} /> : <CloudRain size={20} />}
        </span>
        <div className="rain-alert-copy">
          <strong>{alert.headline}</strong>
          <span>
            {alert.detail}
            {coveredCount > 0 && (
              <>
                {' '}
                <span aria-hidden="true">·</span> {coveredCount}{' '}
                {coveredCount === 1 ? 'rolê coberto' : 'rolês cobertos'}
              </>
            )}
          </span>
        </div>
        <div className="rain-alert-actions">
          <Link href={alert.targetHref} className="rain-alert-link">
            Ver cobertos <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          {onDismiss && (
            <button
              type="button"
              className="rain-alert-dismiss"
              onClick={onDismiss}
              aria-label="Dispensar aviso de clima"
              title="Dispensar aviso"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </m.aside>
    </LazyMotion>
  );
}

export function RainAlertBanner({
  events = [],
  weekendStartDate,
  placement = 'home',
  className,
}: {
  events?: Event[];
  weekendStartDate?: string;
  placement?: 'home' | 'weekend';
  className?: string;
}) {
  const [forecasts, setForecasts] = useState<DailyForecast[]>([]);
  const [settings, setSettings] = useState<RainAlertSettings>(
    initialRainAlertSettings,
  );
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const now = useNow();

  useEffect(() => {
    let active = true;
    void fetchIpatingaForecast().then((data) => {
      if (active && data.length) setForecasts(data);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function refreshSettings() {
      try {
        const response = await request('/api/rain-alert', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        const parsed = rainAlertSettingsSchema.safeParse(data.settings);
        if (active && parsed.success) setSettings(parsed.data);
      } catch {}
    }
    void refreshSettings();
    window.addEventListener('focus', refreshSettings);
    window.addEventListener('tr:rain-alert-refresh', refreshSettings);
    const timer = setInterval(refreshSettings, 60000);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', refreshSettings);
      window.removeEventListener('tr:rain-alert-refresh', refreshSettings);
    };
  }, []);

  const alert = useMemo(
    () =>
      evaluateWeekendRainAlert(
        forecasts,
        new Date(now),
        weekendStartDate,
        settings,
        placement,
      ),
    [forecasts, now, weekendStartDate, settings, placement],
  );

  const dismissStorageKey = alert
    ? `${DISMISS_PREFIX}${alert.weekendStart}:${alert.kind}`
    : null;

  useEffect(() => {
    if (!dismissStorageKey) return;
    try {
      if (sessionStorage.getItem(dismissStorageKey) === '1') {
        setDismissedKey(dismissStorageKey);
      }
    } catch {}
  }, [dismissStorageKey]);

  const coveredCount = useMemo(() => {
    if (!alert || !events.length) return 0;
    const current = new Date(now);
    if (weekendStartDate) {
      return weekendEvents(events, weekendStartDate, current).filter(
        (event) => event.environment === 'coberto',
      ).length;
    }
    return coveredEvents(events, current, 'weekend').length;
  }, [alert, events, now, weekendStartDate]);

  if (!alert || (dismissStorageKey && dismissedKey === dismissStorageKey)) {
    return null;
  }

  const dismiss = () => {
    if (!dismissStorageKey) return;
    setDismissedKey(dismissStorageKey);
    try {
      sessionStorage.setItem(dismissStorageKey, '1');
    } catch {}
  };

  return (
    <RainAlertBannerView
      alert={alert}
      coveredCount={coveredCount}
      className={className}
      onDismiss={dismiss}
    />
  );
}

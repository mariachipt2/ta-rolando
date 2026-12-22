"use client";
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CloudRain, X } from 'lucide-react';
import { LazyMotion, domAnimation, m, useReducedMotion } from 'motion/react';
import type { Event } from '@/lib/types';
import { coveredEvents } from '@/lib/covered-events';
import { weekendEvents } from '@/lib/weekend';
import { useNow } from '@/lib/use-now';
import {
  evaluateWeekendRainAlert,
  fetchIpatingaForecast,
  type DailyForecast,
} from '@/lib/rain-alert';

const DISMISS_PREFIX = 'tr:rain-alert-dismissed:';

export function RainAlertBanner({
  events = [],
  weekendStartDate,
  className,
}: {
  events?: Event[];
  weekendStartDate?: string;
  className?: string;
}) {
  const [forecasts, setForecasts] = useState<DailyForecast[]>([]);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const now = useNow();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    void fetchIpatingaForecast().then((data) => {
      if (active && data.length) setForecasts(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const alert = useMemo(
    () => evaluateWeekendRainAlert(forecasts, new Date(now), weekendStartDate),
    [forecasts, now, weekendStartDate],
  );

  const dismissStorageKey = alert ? `${DISMISS_PREFIX}${alert.weekendStart}` : null;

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
    <LazyMotion features={domAnimation} strict>
      <m.aside
        className={className ? `rain-alert-banner ${className}` : 'rain-alert-banner'}
        role="status"
        aria-live="polite"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className="rain-alert-icon" aria-hidden="true">
          <CloudRain size={20} />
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
          <button
            type="button"
            className="rain-alert-dismiss"
            onClick={dismiss}
            aria-label="Dispensar aviso de chuva"
            title="Dispensar aviso"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </m.aside>
    </LazyMotion>
  );
}

"use client";
import { useMemo } from 'react';
import { CalendarDays, ImageOff, Umbrella, Ticket, Plus } from 'lucide-react';
import type { Event } from '@/lib/types';
import { computeAdminHealth } from '@/lib/admin-health';

export function AdminWeekendThermometer({
  events,
  now,
  onEditEvent,
  onNewEvent,
  onOpenInstagram,
}: {
  events: Event[];
  now: Date;
  onEditEvent: (event: Event) => void;
  onNewEvent: () => void;
  onOpenInstagram: () => void;
}) {
  const health = useMemo(() => computeAdminHealth(events, now), [events, now]);
  const emptyDays = health.days.filter((d) => d.count === 0).length;

  return (
    <section
      className="admin-thermometer"
      aria-label="Termômetro da semana e saúde dos eventos"
    >
      <div className="admin-thermometer-block">
        <div className="admin-thermometer-head">
          <div>
            <span className="eyebrow">TERMÔMETRO DO FIM DE SEMANA</span>
            <h3>
              {health.days[0].shortDate} a {health.days[2].shortDate}
              {emptyDays > 0 && (
                <small className="thermometer-warn">
                  {' '}
                  · {emptyDays === 1 ? '1 dia sem rolê' : `${emptyDays} dias sem rolê`}
                </small>
              )}
            </h3>
          </div>
          <div className="admin-thermometer-btns">
            <button
              type="button"
              className="button secondary"
              onClick={onNewEvent}
            >
              <Plus size={15} aria-hidden="true" /> Cadastrar
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={onOpenInstagram}
            >
              <CalendarDays size={15} aria-hidden="true" /> Artes
            </button>
          </div>
        </div>
        <div className="admin-thermometer-days">
          {health.days.map((d) => (
            <div
              key={d.key}
              className={`thermometer-day is-${d.level}`}
              title={`${d.label} (${d.shortDate}): ${d.count} ${d.count === 1 ? 'evento publicado' : 'eventos publicados'}`}
            >
              <div className="thermometer-day-top">
                <span>{d.label}</span>
                <small>{d.shortDate}</small>
              </div>
              <strong>
                {d.count} {d.count === 1 ? 'rolê' : 'rolês'}
              </strong>
              <span className="thermometer-status">
                {d.level === 'empty'
                  ? 'Sem eventos'
                  : d.level === 'low'
                    ? 'Poucos rolês'
                    : 'Bem coberto'}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="admin-thermometer-block">
        <div className="admin-thermometer-head">
          <div>
            <span className="eyebrow">SAÚDE DOS PRÓXIMOS EVENTOS</span>
            <h3>Pendências rápidas de preenchimento</h3>
          </div>
        </div>
        <div className="admin-health-chips">
          <button
            type="button"
            className={
              'admin-health-chip' + (health.missingPhoto.length ? ' has-issue' : '')
            }
            disabled={!health.missingPhoto.length}
            onClick={() =>
              health.missingPhoto[0] && onEditEvent(health.missingPhoto[0])
            }
          >
            <ImageOff size={16} aria-hidden="true" />
            <span>Sem foto</span>
            <strong>{health.missingPhoto.length}</strong>
          </button>
          <button
            type="button"
            className={
              'admin-health-chip' +
              (health.missingEnvironment.length ? ' has-issue' : '')
            }
            disabled={!health.missingEnvironment.length}
            onClick={() =>
              health.missingEnvironment[0] &&
              onEditEvent(health.missingEnvironment[0])
            }
          >
            <Umbrella size={16} aria-hidden="true" />
            <span>Sem ambiente</span>
            <strong>{health.missingEnvironment.length}</strong>
          </button>
          <button
            type="button"
            className={
              'admin-health-chip' + (health.missingPrice.length ? ' has-issue' : '')
            }
            disabled={!health.missingPrice.length}
            onClick={() =>
              health.missingPrice[0] && onEditEvent(health.missingPrice[0])
            }
          >
            <Ticket size={16} aria-hidden="true" />
            <span>Sem valor</span>
            <strong>{health.missingPrice.length}</strong>
          </button>
        </div>
      </div>
    </section>
  );
}

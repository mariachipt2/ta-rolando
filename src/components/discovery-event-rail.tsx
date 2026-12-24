"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
import { useReducedMotion } from "motion/react";
import type { Event } from "@/lib/types";
import { displayDate } from "@/lib/dates";
import { confirmedPriceRange, formatMoney } from "@/lib/pricing";
import { useNow } from "@/lib/use-now";
import { getEventLiveStatus } from "@/lib/event-live-status";
import { LiveStatusBadge } from "./live-status-badge";

export function EditorialEventCard({
  event: e,
  rank,
}: {
  event: Event;
  rank?: number;
}) {
  const poster = e.cover_url || e.gallery?.[0];
  const price = confirmedPriceRange(e);
  const liveStatus = getEventLiveStatus(e, useNow());
  return (
    <article className={"editorial-event-card" + (rank ? " ranked-event" : "") + (liveStatus?.kind === "live" ? " is-live-now" : "")}>
      <Link href={"/evento/" + e.slug} className="editorial-event-link">
        <div className="editorial-poster-wrap">
          {rank && (
            <span className="editorial-rank" aria-label={"Posição " + rank}>
              {rank}
            </span>
          )}
          <div className="editorial-poster">
            {poster ? (
              <>
                <img
                  className="editorial-poster-backdrop"
                  src={poster}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                />
                <img
                  className="editorial-poster-original"
                  src={poster}
                  alt={"Cartaz de " + e.title}
                  loading="lazy"
                  decoding="async"
                />
              </>
            ) : (
              <div className="editorial-poster-placeholder">
                <CalendarDays size={38} />
                <span>tá rolando</span>
              </div>
            )}
          </div>
        </div>
        <div className="editorial-event-info">
          {liveStatus && <LiveStatusBadge status={liveStatus} compact />}
          <span className="editorial-event-category">
            {e.categories?.name || "Evento"}
          </span>
          <h3>{e.title}</h3>
          <p className="editorial-event-date">
            {displayDate(e.starts_at, e.time_tbd)}
          </p>
          <p>
            {e.venue_name}
            {e.neighborhood ? " · " + e.neighborhood : ""}
          </p>
          <span className="editorial-price">
            {e.is_free
              ? "Grátis"
              : price
                ? price.min === price.max
                  ? formatMoney(price.min)
                  : `${formatMoney(price.min)} a ${formatMoney(price.max)}`
                : "Consultar valor"}
          </span>
          {!!e.change_notice && (
            <span className="editorial-change">Informações atualizadas</span>
          )}
          <span className="editorial-event-cta">
            Ver evento <ArrowUpRight size={15} />
          </span>
        </div>
      </Link>
    </article>
  );
}

export function DiscoveryEventRail({
  events,
  ranked = false,
  title,
  subtitle,
  id,
}: {
  events: Event[];
  ranked?: boolean;
  title: string;
  subtitle: string;
  id?: string;
}) {
  const ref = useRef<HTMLUListElement>(null),
    reduceMotion = useReducedMotion();
  const [start, setStart] = useState(true),
    [end, setEnd] = useState(true);
  const update = () => {
    const list = ref.current;
    if (list) {
      setStart(list.scrollLeft <= 2);
      setEnd(list.scrollLeft + list.clientWidth >= list.scrollWidth - 2);
    }
  };
  useEffect(() => {
    update();
    const list = ref.current;
    if (!list) return;
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => observer.disconnect();
  }, [events.length]);
  if (!events.length) return null;
  const move = (direction: number) =>
    ref.current?.scrollBy({
      left: direction * ref.current.clientWidth * 0.8,
      behavior: reduceMotion ? "instant" : "smooth",
    });
  return (
    <section className="discovery-rail" id={id} aria-label={title}>
      <div className="discovery-rail-heading">
        <div>
          <span className="eyebrow">{subtitle}</span>
          <h2>
            {title}
            <span className="rail-count">{events.length}</span>
          </h2>
        </div>
        {!(start && end) && (
          <div className="discovery-rail-arrows">
            <button
              type="button"
              aria-label={"Voltar em " + title}
              disabled={start}
              onClick={() => move(-1)}
            >
              <ChevronLeft size={19} />
            </button>
            <button
              type="button"
              aria-label={"Avançar em " + title}
              disabled={end}
              onClick={() => move(1)}
            >
              <ChevronRight size={19} />
            </button>
          </div>
        )}
      </div>
      <ul
        className="discovery-rail-list"
        ref={ref}
        onScroll={update}
        tabIndex={0}
        aria-label={"Eventos de " + title}
      >
        {events.map((event, index) => (
          <li key={event.id}>
            <EditorialEventCard
              event={event}
              rank={ranked ? index + 1 : undefined}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

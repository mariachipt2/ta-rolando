"use client";
import {useNow} from '@/lib/use-now';
import Link from "next/link";
import { MapPin, ArrowUpRight, Users, CalendarDays } from "lucide-react";
import type { Event } from "@/lib/types";
import { displayDate,upcoming } from "@/lib/dates";
import {CompareButton} from './compare-selection';
import {EnvironmentBadge} from './environment-badge';
import {LiveStatusBadge} from './live-status-badge';
import {getEventLiveStatus} from '@/lib/event-live-status';
import {EventNotice} from "./event-notice";
import {InstagramLink} from './instagram-link';
export function EventCard({ event: e, rank }: { event: Event; rank?: number }) {
  const nowMs=useNow();
  const now=new Date(nowMs);
  const liveStatus=getEventLiveStatus(e,nowMs);
  const cover=e.cover_url||e.gallery?.[0];
  return (
    <article className={"event-card"+(liveStatus?.kind==='live'?' is-live-now':'')}>
      <Link href={"/evento/" + e.slug} className="cover">
        {cover ? (
          <img
            src={cover}
            alt={e.title}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
          />
        ) : (
          <div className="cover-placeholder">
            <span>tá rolando</span>
            <CalendarDays size={54} />
          </div>
        )}
        {liveStatus && <LiveStatusBadge status={liveStatus} />}
        <span className={"price-tag " + (e.is_free ? "free" : "")}>
          {e.status === "cancelled"
            ? "Cancelado"
            : !upcoming(e,now)
              ? "Encerrado"
              : e.sold_out
              ? "Ingressos esgotados"
              : e.is_free
              ? "Entrada gratuita"
              : e.price || "Evento pago"}
        </span>
        {rank && <b className="rank">#{rank}</b>}
      </Link>
      <div className="card-body">
        <EventNotice event={e} compact/>
        <span className="eyebrow">{e.categories?.name || "Evento"}</span>
        <Link href={"/evento/" + e.slug}>
          <h3>{e.title}</h3>
        </Link>
        <p className="event-date">
          <CalendarDays size={15} />
          {displayDate(e.starts_at, e.time_tbd)}
        </p>
        <p>
          <MapPin size={15} />
          {e.venue_name} · {e.neighborhood || e.city}
        </p>
        <EnvironmentBadge value={e.environment} compact/>
        <div className="card-bottom">
          {e.interest_count>0&&<span>
            <Users size={15} />
            {e.interest_count}{" "}
            {e.interest_count === 1 ? "pessoa vai" : "pessoas vão"}
          </span>}
          <div className="card-links">
          <InstagramLink url={e.instagram_url} compact/>
          <Link href={"/evento/" + e.slug} className="event-details-link">
            Ver evento <ArrowUpRight size={18} />
          </Link>
          </div>
        </div>
        <CompareButton id={e.id} title={e.title} compact/>
      </div>
    </article>
  );
}

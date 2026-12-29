"use client";
import { Ticket } from "lucide-react";
import type { Event } from "@/lib/types";
import { upcoming } from "@/lib/dates";
import { Attendance } from "./attendance";
import { CalendarDownload } from "./calendar-download";
import { Share } from "./share";
import { ReportEvent } from "./report-event";
import { TicketLink } from "./ticket-link";

export function EventActions({ event: e }: { event: Event }) {
  const unavailable = e.status === "cancelled" || !upcoming(e);
  const ticket = !unavailable && !e.sold_out ? e.ticket_url : "";
  const price = e.is_free ? "Entrada gratuita" : e.price || "Valor a confirmar";
  let seller = "";
  try {
    seller = new URL(ticket).hostname.replace(/^www\./, "");
  } catch {}
  return (
    <aside
      className="detail-aside event-actions"
      aria-label="Planeje este rolê"
    >
      <span className="eyebrow">ESSE ROLÊ TEM A SUA CARA?</span>
      <h2>Bora nesse?</h2>
      <p className="event-actions-lead">
        Guarde o plano e combine com a turma.
      </p>
      <Attendance
        id={e.id}
        count={e.interest_count}
        event={e}
        disabled={unavailable}
        prominent
        floating={{ title: e.title, price, ticket }}
      />
      <section
        className={
          "event-ticket-card" +
          (e.sold_out || unavailable ? " is-unavailable" : "")
        }
        aria-label="Entrada e ingressos"
      >
        <div className="event-ticket-heading">
          <Ticket size={20} aria-hidden="true" />
          <span>
            {e.sold_out
              ? "INGRESSOS ESGOTADOS"
              : unavailable
                ? "EVENTO INDISPONÍVEL"
                : "ENTRADA / INGRESSOS"}
          </span>
        </div>
        <strong className="event-ticket-price">{price}</strong>
        {ticket ? (
          <>
            <TicketLink id={e.id} url={ticket} />
            <small>Compra na plataforma oficial · {seller}</small>
          </>
        ) : (
          <small>
            {e.sold_out
              ? "Consulte a organização sobre possíveis novos lotes."
              : unavailable
                ? "As informações ficam disponíveis para consulta."
                : e.is_free
                  ? "Confira no evento se é necessário retirar ingresso."
                  : "Consulte a organização para saber como garantir sua entrada."}
          </small>
        )}
      </section>
      <div className="event-secondary-actions">
        <Share title={e.title} id={e.id} ticket="" event={e} />
        <CalendarDownload id={e.id} />
      </div>
      <ReportEvent id={e.id} />
    </aside>
  );
}

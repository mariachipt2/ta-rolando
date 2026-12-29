"use client";
import { request, navigate } from "@/lib/transport";
import { useEffect, useState, useRef } from "react";
import Script from "next/script";
import { Check, Plus, Sparkles, Users } from "lucide-react";
import type { Event } from "@/lib/types";
import { TicketLink } from "./ticket-link";
import { HolographicPassModal } from "./holographic-pass";
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id: string) => void;
      remove: (id: string) => void;
    };
  }
}
export function Attendance({
  id,
  count,
  event,
  disabled = false,
  onChange,
  prominent = false,
  floating,
}: {
  id: string;
  count: number;
  event?: Event;
  disabled?: boolean;
  onChange?: (attending: boolean) => void;
  prominent?: boolean;
  floating?: { title: string; price: string; ticket: string };
}) {
  const [going, setGoing] = useState(false),
    [passOpen, setPassOpen] = useState(false),
    [total, setTotal] = useState(count),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [token, setToken] = useState("");
  const [showFloating, setShowFloating] = useState(false);
  const mainButton = useRef<HTMLButtonElement>(null),
    mainArea = useRef<HTMLDivElement>(null),
    saving = useRef(false);
  useEffect(() => {
    if (!floating || !mainButton.current || !window.IntersectionObserver)
      return;
    const observer = new IntersectionObserver(([entry]) =>
      setShowFloating(!entry.isIntersecting),
    );
    observer.observe(mainButton.current);
    return () => observer.disconnect();
  }, [!!floating]);
  const box = useRef<HTMLDivElement>(null),
    widget = useRef<string | null>(null);
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const render = () => {
    if (box.current && window.turnstile && widget.current === null)
      widget.current = window.turnstile.render(box.current, {
        sitekey,
        theme: "dark",
        size: prominent ? "compact" : "normal",
        callback: (v: string) => setToken(v),
        "expired-callback": () => setToken(""),
      });
  };
  useEffect(() => {
    let active = true;
    setReady(false);
    setError("");
    request("/api/attendance", { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok)
          throw Error(
            data.error ||
              "Não foi possível consultar sua marcação. Tente novamente.",
          );
        return data;
      })
      .then((d) => {
        if (active) {
          setGoing(d.ids.includes(id));
          setReady(true);
        }
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Error && e.message
              ? e.message
              : "Não foi possível consultar sua marcação. Tente novamente.",
          );
      });
    render();
    return () => {
      active = false;
      if (widget.current && window.turnstile) {
        window.turnstile.remove(widget.current);
        widget.current = null;
      }
    };
  }, [id, attempt]);
  async function toggle() {
    if (
      saving.current ||
      !ready ||
      (disabled && !going) ||
      (!going && !!sitekey && !token)
    )
      return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const r = await request("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: id, attending: !going, token }),
        signal: AbortSignal.timeout(20000),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setGoing(d.attending);
      setTotal(d.count);
      if (d.attending && event) setPassOpen(true);
      onChange?.(d.attending);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar.");
    } finally {
      saving.current = false;
      setBusy(false);
      if (widget.current) window.turnstile?.reset(widget.current);
      setToken("");
    }
  }
  return (
    <div
      className={"attendance" + (prominent ? " attendance-prominent" : "")}
      ref={mainArea}
      tabIndex={-1}
    >
      {total > 0 && (
        <p>
          <Users size={17} />
          {total} {total === 1 ? "pessoa marcou" : "pessoas marcaram"} “Eu vou!”
        </p>
      )}
      <button
        ref={mainButton}
        type="button"
        aria-pressed={going}
        className={
          "button attendance-button " +
          (going ? "is-going secondary" : "lime-button")
        }
        disabled={
          !ready ||
          busy ||
          (disabled && !going) ||
          (!going && !!sitekey && !token)
        }
        onClick={toggle}
      >
        {going ? <Check size={20} /> : <Plus size={20} />}{" "}
        {busy
          ? "Salvando…"
          : going
            ? "Tá na minha agenda"
            : disabled
              ? "Evento indisponível"
              : "Eu vou!"}
      </button>
      {going && (
        <small role="status">
          Salvo na sua agenda. Toque novamente para retirar.
        </small>
      )}
      {going && event && (
        <button
          type="button"
          className="button secondary holo-pass-trigger"
          onClick={() => setPassOpen(true)}
        >
          <Sparkles size={16} aria-hidden="true" /> Ver meu Passe Holográfico
        </button>
      )}
      {event && (
        <HolographicPassModal
          open={passOpen}
          event={event}
          attendeeNumber={Math.max(1, total)}
          onClose={() => setPassOpen(false)}
        />
      )}
      {sitekey && !disabled && (
        <>
          <Script
            src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
            onReady={render}
          />
          <div className="attendance-verification" ref={box} />
        </>
      )}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      {error && !ready && (
        <button
          className="button secondary"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Tentar novamente
        </button>
      )}
      {!going && sitekey && !disabled && !token && (
        <small>Conclua a verificação acima para salvar na sua agenda.</small>
      )}
      <small>Salva seu interesse. Não reserva nem garante ingresso.</small>
      {floating && showFloating && !disabled && (
        <div
          className="event-mobile-actions"
          role="region"
          aria-label="Ações rápidas do evento"
        >
          <div className="event-mobile-summary">
            <strong>{floating.title}</strong>
            <span>{floating.price}</span>
          </div>
          {error && (
            <small className="error-text" role="alert">
              {error}
            </small>
          )}
          <div className="event-mobile-buttons">
            <button
              type="button"
              className={
                "button attendance-button " +
                (going ? "is-going secondary" : "lime-button")
              }
              aria-pressed={going}
              disabled={busy}
              onClick={() => {
                if (!ready || (!going && !!sitekey && !token)) {
                  mainArea.current?.scrollIntoView({
                    behavior: window.matchMedia(
                      "(prefers-reduced-motion: reduce)",
                    ).matches
                      ? "instant"
                      : "smooth",
                    block: "center",
                  });
                  mainArea.current?.focus({ preventScroll: true });
                } else void toggle();
              }}
            >
              {going ? (
                <Check size={18} aria-hidden="true" />
              ) : (
                <Plus size={18} aria-hidden="true" />
              )}
              {busy ? "Salvando…" : going ? "Na minha agenda" : "Eu vou!"}
            </button>
            {floating.ticket && (
              <TicketLink id={id} url={floating.ticket} compact />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

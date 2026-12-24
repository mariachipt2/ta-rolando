"use client";
import { request } from "@/lib/transport";
import { ignoreBrowserTraffic } from "@/lib/analytics-traffic";
import { useEffect, useState } from "react";
import { Copy, Share2, ExternalLink, MessageCircle, Check } from "lucide-react";
import {
  buildWhatsappInvite,
  buildWhatsappShareUrl,
  eventPublicUrl,
  type InviteEvent,
} from "@/lib/whatsapp-invite";

export function Share({
  title,
  id,
  ticket,
  event,
}: {
  title: string;
  id: string;
  ticket: string;
  event?: InviteEvent;
}) {
  const [copied, setCopied] = useState<"none" | "link" | "invite">("none");
  const [sharing, setSharing] = useState(false);
  const [pageHref, setPageHref] = useState("");

  useEffect(() => {
    setPageHref(typeof window !== "undefined" ? window.location.href : "");
  }, [id]);

  useEffect(() => {
    setCopied("none");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let sent = false;
    const schedule = () => {
      clearTimeout(timer);
      if (
        sent ||
        document.visibilityState !== "visible" ||
        ignoreBrowserTraffic()
      )
        return;
      timer = setTimeout(() => {
        if (document.visibilityState !== "visible" || ignoreBrowserTraffic())
          return;
        sent = true;
        request("/api/metrics", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event_id: id, kind: "view" }),
        }).catch(() => {});
      }, 2000);
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [id]);

  const resolvedUrl = event
    ? eventPublicUrl(event.slug, pageHref || undefined)
    : pageHref;
  const inviteText =
    event && resolvedUrl ? buildWhatsappInvite(event, resolvedUrl) : "";

  async function copyText(text: string, kind: "link" | "invite") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
    } catch {
      window.prompt(kind === "invite" ? "Copie o convite:" : "Copie o link:", text);
    }
  }

  async function shareEvent() {
    const url = location.href;
    const data = {
      title,
      text: inviteText || `Bora nesse rolê? ${title}`,
      url,
    };
    if (!navigator.share || (navigator.canShare && !navigator.canShare(data))) {
      await copyText(inviteText || url, inviteText ? "invite" : "link");
      return;
    }
    setSharing(true);
    try {
      await navigator.share(data);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        await copyText(url, "link");
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="share-buttons">
      {ticket && (
        <a
          href={ticket}
          target="_blank"
          rel="noopener noreferrer"
          className="button primary"
          onClick={() => {
            if (ignoreBrowserTraffic()) return;
            request("/api/metrics", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ event_id: id, kind: "ticket" }),
              keepalive: true,
            }).catch(() => {});
          }}
        >
          Ingressos oficiais <ExternalLink size={16} />
        </a>
      )}
      {inviteText && (
        <>
          <a
            href={buildWhatsappShareUrl(inviteText)}
            target="_blank"
            rel="noopener noreferrer"
            className="button lime-button"
          >
            <MessageCircle size={16} aria-hidden="true" /> Convidar no WhatsApp
          </a>
          <button
            type="button"
            className="button secondary"
            onClick={() => copyText(inviteText, "invite")}
          >
            {copied === "invite" ? (
              <Check size={16} aria-hidden="true" />
            ) : (
              <Copy size={16} aria-hidden="true" />
            )}
            <span aria-live="polite">
              {copied === "invite" ? "Convite copiado!" : "Copiar convite"}
            </span>
          </button>
        </>
      )}
      <button
        type="button"
        className="button secondary"
        disabled={sharing}
        onClick={shareEvent}
      >
        <Share2 size={16} aria-hidden="true" /> Compartilhar
      </button>
      <button
        className="button secondary"
        type="button"
        onClick={() => copyText(location.href, "link")}
      >
        {copied === "link" ? (
          <Check size={16} aria-hidden="true" />
        ) : (
          <Copy size={16} aria-hidden="true" />
        )}
        <span aria-live="polite">
          {copied === "link" ? "Link copiado!" : "Copiar link"}
        </span>
      </button>
    </div>
  );
}

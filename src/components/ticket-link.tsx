"use client";
import { ExternalLink } from "lucide-react";
import { request } from "@/lib/transport";
import { ignoreBrowserTraffic } from "@/lib/analytics-traffic";

export function TicketLink({
  id,
  url,
  compact = false,
}: {
  id: string;
  url: string;
  compact?: boolean;
}) {
  return (
    <a
      className={
        "button ticket-link " + (compact ? "secondary" : "lime-button")
      }
      href={url}
      target="_blank"
      rel="noopener noreferrer"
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
      {compact ? "Ingressos" : "Ver ingressos"}
      <ExternalLink size={17} aria-hidden="true" />
    </a>
  );
}

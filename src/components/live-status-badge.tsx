"use client";
import type { EventLiveStatus } from '@/lib/event-live-status';

export function LiveStatusBadge({
  status,
  compact = false,
}: {
  status: EventLiveStatus | null;
  compact?: boolean;
}) {
  if (!status) return null;
  const isLive = status.kind === 'live';
  return (
    <span
      className={[
        'live-status-badge',
        isLive ? 'is-live' : 'is-soon',
        compact ? 'is-compact' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <i className="live-status-dot" aria-hidden="true" />
      <span>{status.label}</span>
    </span>
  );
}

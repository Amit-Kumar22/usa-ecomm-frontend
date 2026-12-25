import React from 'react';
import type { RateLimitCountdown } from '../../hooks/use-rate-limit-countdown';

/** Shows a useRateLimitCountdown's message and live countdown; renders nothing when idle. */
export default function RateLimitNotice({ limit }: { limit: RateLimitCountdown }) {
  if (!limit.message) return null;
  return (
    <div className={`rate-limit-notice ${limit.ready ? 'is-ready' : 'is-waiting'}`}>
      {/* Announced once per change of message, not every second. */}
      <span role="status" aria-live="polite">{limit.message}</span>
      {limit.countdownText && <span className="rate-limit-countdown">{limit.countdownText}</span>}
    </div>
  );
}

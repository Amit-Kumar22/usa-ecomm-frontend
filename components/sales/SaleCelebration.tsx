'use client';

import React, { useEffect, useState } from 'react';

/** The slowest piece starts after 1.3s and falls for 4.4s. */
const DURATION_MS = 5900;
const FESTIVE = ['#F6B550', '#C2410C', '#FFE2A0', '#4D9C72', '#8F1930', '#FFFFFF'];
const GOLD = ['#F6B550', '#FFE2A0', '#FFD166', '#E9A23B', '#4D9C72', '#8F1930'];

type Piece = { shape: string; style: React.CSSProperties };

const between = (min: number, max: number) => min + Math.random() * (max - min);
const px = (min: number, max: number) => `${Math.round(between(min, max))}px`;
const sec = (min: number, max: number) => `${between(min, max).toFixed(2)}s`;

function makePieces(newYear: boolean, soft: boolean): Piece[] {
  const colours = newYear ? GOLD : FESTIVE;
  const phone = window.innerWidth < 640;
  const hero = document.querySelector('.sale-hero')?.getBoundingClientRect();
  const top = hero?.top ?? 160;
  const bottom = hero?.bottom ?? 300;
  const reach = Math.min(window.innerWidth * 0.46, 620);
  const pieces: Piece[] = [];
  const add = (shape: string, colour: number, style: Record<string, string>) => {
    pieces.push({ shape, style: { color: colours[colour % colours.length], ...style } as React.CSSProperties });
  };

  // Two bursts from the banner's lower corners. An upcoming sale waits for its start to get these.
  const burst = soft ? 0 : phone ? 13 : 26;
  for (let i = 0; i < burst * 2; i += 1) {
    const left = i % 2 === 0;
    add(`is-burst ${['is-strip', 'is-dot', 'is-strip', 'is-spark'][(i >> 1) % 4]}`, i >> 1, {
      left: left ? '3%' : '97%',
      top: `${Math.round(bottom)}px`,
      animationDelay: sec(0, 0.35),
      animationDuration: sec(2.2, 3.3),
      '--x': `${Math.round(between(0.08, 1) * reach) * (left ? 1 : -1)}px`,
      '--up': `-${px(60, Math.max(120, bottom - 40))}`,
      '--fall': px(180, 420),
      '--spin': `${Math.round(between(-900, 900))}deg`,
    });
  }

  // Marigold petals, ribbons and stars drifting down from under the header.
  const falling = phone ? 12 : 26;
  for (let i = 0; i < falling; i += 1) {
    const shape = soft ? 'is-spark' : ['is-petal', 'is-spark', 'is-petal', 'is-ribbon'][i % 4];
    add(`is-fall ${shape}`, i, {
      left: `${(((i + Math.random()) / falling) * 100).toFixed(1)}%`,
      ...(shape === 'is-petal' ? { color: i % 8 === 0 ? '#E8752A' : '#F39A1F' } : {}),
      animationDelay: sec(0.1, 1.3),
      animationDuration: sec(3, 4.4),
      '--x': px(-70, 70),
      '--spin': `${Math.round(between(-420, 420))}deg`,
    });
  }

  // Sparkles twinkling on and around the banner.
  const twinkles = phone ? 7 : 14;
  for (let i = 0; i < twinkles; i += 1) {
    add('is-twinkle is-spark', i % 3, {
      left: `${(((i + Math.random()) / twinkles) * 94 + 3).toFixed(1)}%`,
      top: `${Math.round(between(top - 6, bottom + 30))}px`,
      animationDelay: sec(0.3, 2.4),
      animationDuration: sec(1, 1.5),
      '--size': between(0.7, 1.35).toFixed(2),
    });
  }
  return pieces;
}

/**
 * The celebration when a sale page opens (sale-detail.css), a few seconds long. It never takes clicks, is
 * removed when finished, and is skipped for visitors who prefer reduced motion. `soft` (an upcoming sale)
 * has only stars and sparkles; when the sale starts while the page is open, the full one plays.
 */
export default function SaleCelebration({ saleId, newYear, soft = false }: { saleId: string; newYear: boolean; soft?: boolean }) {
  const [pieces, setPieces] = useState<Piece[] | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let end: number | undefined;
    // After the banner has started to come in.
    const start = window.setTimeout(() => {
      setPieces(makePieces(newYear, soft));
      end = window.setTimeout(() => setPieces(null), DURATION_MS);
    }, 250);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
      setPieces(null);
    };
  }, [saleId, newYear, soft]);

  if (!pieces) return null;
  return (
    <div className="sale-celebration" aria-hidden="true">
      {pieces.map((p, i) => <i key={i} className={p.shape} style={p.style} />)}
    </div>
  );
}

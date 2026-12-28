'use client';

import React, { useEffect, useState } from 'react';

const DURATION_MS = 4200;
const PIECES = 40;
const FESTIVE = ['#F6B550', '#FFE2A0', '#E8752A', '#4D9C72', '#FFFFFF'];
const GOLD = ['#F6B550', '#FFE2A0', '#FFD166', '#E9A23B', '#4D9C72'];

type Piece = { shape: string; style: React.CSSProperties };

function makePieces(newYear: boolean): Piece[] {
  const colours = newYear ? GOLD : FESTIVE;
  return Array.from({ length: PIECES }, (_, i) => ({
    // Gold sparkles belong to New Year sales; other sales get plain confetti.
    shape: newYear && i % 3 === 0 ? 'is-spark' : i % 3 === 1 ? 'is-dot' : 'is-strip',
    style: {
      left: `${((i + Math.random()) / PIECES) * 100}%`,
      color: colours[i % colours.length],
      animationDelay: `${(Math.random() * 1.1).toFixed(2)}s`,
      animationDuration: `${(2 + Math.random()).toFixed(2)}s`,
      '--drift': `${Math.round(Math.random() * 80 - 40)}px`,
      '--spin': `${Math.round(Math.random() * 720 - 360)}deg`,
    } as React.CSSProperties,
  }));
}

/**
 * A few seconds of confetti over the top of a sale page, once per sale per browser session. It never
 * takes clicks, is removed when finished, and is skipped for visitors who prefer reduced motion.
 */
export default function SaleCelebration({ saleId, newYear }: { saleId: string; newYear: boolean }) {
  const [pieces, setPieces] = useState<Piece[] | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const key = `sale-celebrated:${saleId}`;
    let end: number | undefined;
    const start = window.setTimeout(() => {
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, '1');
      } catch {
        // Storage blocked: play it anyway.
      }
      setPieces(makePieces(newYear));
      end = window.setTimeout(() => setPieces(null), DURATION_MS);
    }, 150);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
      setPieces(null);
    };
  }, [saleId, newYear]);

  if (!pieces) return null;
  return (
    <div className="sale-celebration" aria-hidden="true">
      {pieces.map((p, i) => <i key={i} className={p.shape} style={p.style} />)}
    </div>
  );
}

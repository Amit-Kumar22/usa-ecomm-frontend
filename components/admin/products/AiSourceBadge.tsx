'use client';

import React from 'react';
import { Check } from 'lucide-react';
import type { ProductDraftSource } from '../../../types/product-ai-draft.types';
import styles from './AiProductDraft.module.css';

/** Marks a guess or a label reading; values from photos and notes are not marked. */
export default function AiSourceBadge({ source, onConfirm }: { source: ProductDraftSource | null; onConfirm?: () => void }) {
  if (source === 'LABEL') return <span className={`${styles.sourceBadge} ${styles.sourceLabel}`}>Label se padha</span>;
  if (source !== 'ESTIMATE') return null;
  return (
    <span className={`${styles.sourceBadge} ${styles.sourceEstimate}`}>
      AI ka andaaza, check karein
      {onConfirm && <button type="button" onClick={onConfirm} aria-label="Check kar liya, sahi hai" title="Check kar liya, sahi hai"><Check size={11} /></button>}
    </span>
  );
}

'use client';

import React from 'react';
import { ShieldAlert, X } from 'lucide-react';
import type { ProductDraftComplianceNote } from '../../../types/product-ai-draft.types';
import styles from './AiProductDraft.module.css';

const TONE = { HIGH: styles.checkHigh, MEDIUM: styles.checkMedium, LOW: styles.checkLow };

/** US import and labelling points from the AI draft, most serious first. Advice only; nothing is blocked. */
export default function AiComplianceBox({ notes, onDismiss }: { notes: ProductDraftComplianceNote[]; onDismiss?: () => void }) {
  if (notes.length === 0) return null;
  return (
    <section className={styles.checks} aria-label="USA checks">
      <div className={styles.checksHead}>
        <ShieldAlert size={15} aria-hidden="true" />
        <strong>USA checks ({notes.length})</strong>
        {onDismiss && <button type="button" onClick={onDismiss} aria-label="Hide USA checks" title="Hide"><X size={14} /></button>}
      </div>
      <ul>
        {notes.map((note, index) => (
          <li key={`${note.code}-${index}`} className={TONE[note.severity]} data-severity={note.severity}>{note.message}</li>
        ))}
      </ul>
    </section>
  );
}

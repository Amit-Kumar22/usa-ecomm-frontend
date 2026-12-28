'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, Sparkles, X } from 'lucide-react';
import { adminProductAiDraftService } from '../../../services/admin/admin-product-ai-draft.service';
import { REWRITE_FIELDS, REWRITE_INSTRUCTION_MAX, rewriteErrorMessage, usableTags, type RewriteFieldKey } from '../../../lib/product-ai-draft';
import type { ProductRewriteRequest } from '../../../types/product-ai-draft.types';
import styles from './AiProductDraft.module.css';

interface Props {
  fieldKey: RewriteFieldKey;
  /** Everything but the instruction, from what the form holds now. */
  request: Omit<ProductRewriteRequest, 'instruction'>;
  token: string | null;
  onUse: (value: string) => void;
  onClose: () => void;
}

// Normally a few seconds; the backup model can need longer.
const TIMEOUT_MS = 95_000;

export default function AiRewriteDialog({ fieldKey, request, token, onUse, onClose }: Props) {
  const { label, max } = REWRITE_FIELDS[fieldKey];
  const isTags = request.field === 'TAGS';
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [options, setOptions] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const controllerRef = useRef<AbortController | null>(null);
  useEffect(() => () => controllerRef.current?.abort(), []);

  const generate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (controllerRef.current) return;
    if (!request.productName && !request.currentValue && !request.details) {
      setError('Pehle product ka naam ya thodi details bharo, AI usi se likhta hai.');
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, TIMEOUT_MS);
    setBusy(true);
    setError('');
    try {
      const text = instruction.trim();
      const res = await adminProductAiDraftService.rewrite({ ...request, ...(text ? { instruction: text } : {}) }, token, controller.signal);
      const nextTags = isTags ? usableTags(res?.tags) : [];
      const nextOptions = isTags ? [] : (Array.isArray(res?.options) ? res.options : []).filter((o) => typeof o === 'string' && o.trim()).map((o) => o.trim()).slice(0, 3);
      setTags(nextTags);
      setOptions(nextOptions);
      if (!nextTags.length && !nextOptions.length) setError('AI ne koi option nahi diya. Instruction badal kar dobara try karein.');
    } catch (err) {
      // Aborted without a timeout: the dialog was closed.
      if (controller.signal.aborted && !timedOut) return;
      setError(timedOut ? 'AI ne jawab dene mein zyada time liya. Dobara try karein.' : rewriteErrorMessage(err));
    } finally {
      clearTimeout(timer);
      controllerRef.current = null;
      setBusy(false);
    }
  };

  const hasResult = options.length > 0 || tags.length > 0;

  return (
    <div className={`modal-backdrop ${styles.backdrop}`} onClick={(event) => event.stopPropagation()}>
      <div className={`${styles.dialog} ${styles.rewriteDialog}`} role="dialog" aria-modal="true" aria-labelledby="ai-rewrite-title">
        <div className={styles.header}>
          <div className={styles.headerTitle}>
            <span className={styles.headerIcon} aria-hidden="true"><Sparkles size={17} /></span>
            <div>
              <h3 id="ai-rewrite-title">AI se dobara likho: {label}</h3>
              <p>Ek option chuno. Save karne tak kuch save nahi hota.</p>
            </div>
          </div>
          <button data-modal-close type="button" className={styles.close} onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className={styles.body}>
          <form id="ai-rewrite-form" onSubmit={generate}>
            <label className={styles.rowLabel} htmlFor="ai-rewrite-instruction">Kya badalna hai? (optional)</label>
            <input
              id="ai-rewrite-instruction"
              className={styles.input}
              value={instruction}
              maxLength={REWRITE_INSTRUCTION_MAX}
              onChange={(event) => setInstruction(event.target.value)}
              placeholder="jaise: chhota karo, Chhath ka zikr karo"
              disabled={busy}
              autoComplete="off"
            />
          </form>
          {error && <div className={`${styles.alert} ${styles.alertError} ${styles.rewriteAlert}`} role="alert"><AlertCircle size={16} aria-hidden="true" /><span>{error}</span></div>}
          <div className={styles.options} aria-live="polite" aria-busy={busy}>
            {options.map((option, index) => (
              <article key={`${index}-${option.slice(0, 40)}`} className={styles.option}>
                <p>{option}</p>
                <div>
                  <small className={option.length > max ? styles.tooLong : undefined}>{option.length > max ? `${option.length} characters; limit ${max} hai, use karke chhota karein` : `${option.length} characters`}</small>
                  <button type="button" className="btn primary small" onClick={() => onUse(option)} disabled={busy}>Use this</button>
                </div>
              </article>
            ))}
            {tags.length > 0 && (
              <article className={styles.option}>
                <div className={styles.variantList}>{tags.map((tag) => <span key={tag} className={styles.variantChip}>{tag}</span>)}</div>
                <div>
                  <small>{tags.length} tags; abhi ke tags ki jagah aayenge</small>
                  <button type="button" className="btn primary small" onClick={() => onUse(tags.join(', '))} disabled={busy}>Use this</button>
                </div>
              </article>
            )}
          </div>
        </div>
        <div className={styles.footer}>
          <button type="button" className="btn ghost small" onClick={onClose}>{busy ? 'Cancel' : 'Close'}</button>
          <button type="submit" form="ai-rewrite-form" className={`btn primary small ${styles.generate}`} disabled={busy}>
            {busy ? <Loader2 size={15} className={styles.spin} /> : <Sparkles size={15} />}
            {busy ? 'Likh raha hai…' : hasResult ? 'Naye options' : 'Options banao'}
          </button>
        </div>
      </div>
    </div>
  );
}

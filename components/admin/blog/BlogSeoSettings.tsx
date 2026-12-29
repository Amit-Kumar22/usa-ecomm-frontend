'use client';

import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { BLOG_LIMITS, type BlogFormErrors, type BlogFormValues } from '../../../lib/admin-blog';
import { SITE_NAME } from '../../../lib/seo';
import styles from './blog.module.css';

type SeoValues = Pick<BlogFormValues, 'title' | 'excerpt' | 'slug' | 'seoTitle' | 'seoDescription'>;

export default function BlogSeoSettings({ values, errors, disabled, onChange, onSlugChange }: {
  values: SeoValues;
  errors: BlogFormErrors;
  disabled: boolean;
  onChange: (change: Partial<Pick<BlogFormValues, 'seoTitle' | 'seoDescription'>>) => void;
  onSlugChange: (slug: string) => void;
}) {
  const invalid = Boolean(errors.seoTitle || errors.seoDescription);
  const [open, setOpen] = useState(false);
  // A problem inside must not stay hidden.
  useEffect(() => { if (invalid) setOpen(true); }, [invalid]);
  return (
    <details className={`panel ${styles.seo}`} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><h3 className={styles.sectionTitle}>SEO settings</h3><ChevronDown size={16} aria-hidden="true" /></summary>
      <div className={styles.stack}>
        <div className={styles.serp} aria-label="Search engine preview">
          <small>{SITE_NAME} › blog › {values.slug || 'made-from-the-title'}</small>
          <b>{values.seoTitle.trim() || `${values.title.trim() || 'Blog title'} | ${SITE_NAME}`}</b>
          <span>{values.seoDescription.trim() || values.excerpt.trim() || 'Add an SEO description or a short excerpt to control this text.'}</span>
        </div>
        <label className="field">
          <span className={styles.labelRow}>SEO title <small>{values.seoTitle.length}/{BLOG_LIMITS.seoTitle}</small></span>
          <input value={values.seoTitle} maxLength={BLOG_LIMITS.seoTitle} disabled={disabled} onChange={(e) => onChange({ seoTitle: e.target.value })} aria-invalid={Boolean(errors.seoTitle)} />
          {errors.seoTitle && <span className="field-error">{errors.seoTitle}</span>}
        </label>
        <label className="field">
          <span className={styles.labelRow}>SEO description <small>{values.seoDescription.length}/{BLOG_LIMITS.seoDescription}</small></span>
          <textarea rows={3} value={values.seoDescription} maxLength={BLOG_LIMITS.seoDescription} disabled={disabled} onChange={(e) => onChange({ seoDescription: e.target.value })} aria-invalid={Boolean(errors.seoDescription)} />
          {errors.seoDescription && <span className="field-error">{errors.seoDescription}</span>}
        </label>
        <label className="field">
          <span className={styles.labelRow}>Slug <small>same as in Basic information</small></span>
          <input value={values.slug} maxLength={BLOG_LIMITS.slug} disabled={disabled} onChange={(e) => onSlugChange(e.target.value)} aria-invalid={Boolean(errors.slug)} />
        </label>
      </div>
    </details>
  );
}

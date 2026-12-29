'use client';

import { formatCmsDate } from '../pages/cmsShared';
import { willSchedule, type BlogFormValues, type PublishTiming } from '../../../lib/admin-blog';
import type { BlogPost, BlogPostStatus } from '../../../types/blog.types';
import styles from './blog.module.css';

export default function BlogPublishPanel({ values, saved, error, disabled, onChange }: {
  values: BlogFormValues;
  /** The post as last loaded; null for a new one. */
  saved: BlogPost | null;
  error?: string;
  disabled: boolean;
  onChange: (change: Partial<BlogFormValues>) => void;
}) {
  const choices: { value: PublishTiming; label: string }[] = [
    ...(saved?.publishedAt ? [{ value: 'keep' as const, label: `Keep ${formatCmsDate(saved.publishedAt)}` }] : []),
    { value: 'now', label: 'Immediately' },
    { value: 'custom', label: 'On a chosen date' },
  ];
  return (
    <div className="panel">
      <h3 className={styles.sectionTitle}>Publishing</h3>
      <div className={styles.stack}>
        <label className="field">
          Status *
          <select value={values.status} disabled={disabled} onChange={(e) => onChange({ status: e.target.value as BlogPostStatus })}>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
          </select>
        </label>
        {values.status === 'DRAFT' ? (
          <p className={styles.hint}>Drafts are not shown in the shop. Choose Published to publish now or schedule a date.</p>
        ) : (
          <fieldset className={styles.timing}>
            <legend>Show in the shop</legend>
            {choices.map((choice) => (
              <label key={choice.value}>
                <input type="radio" name="blog-timing" checked={values.timing === choice.value} disabled={disabled} onChange={() => onChange({ timing: choice.value })} />
                {choice.label}
              </label>
            ))}
            {values.timing === 'custom' && (
              <label className="field">
                Publish date and time
                <input type="datetime-local" value={values.publishAt} disabled={disabled} onChange={(e) => onChange({ publishAt: e.target.value })} aria-invalid={Boolean(error)} />
                {error && <span className="field-error">{error}</span>}
              </label>
            )}
            <p className={styles.hint}>
              {willSchedule(values, saved?.publishedAt)
                ? 'Scheduled: the shop shows this post from that time. Times are in your time zone.'
                : 'The post is live as soon as you save. Times are in your time zone.'}
            </p>
          </fieldset>
        )}
        {saved?.updatedAt && <p className={styles.hint}>Last updated {formatCmsDate(saved.updatedAt)}</p>}
      </div>
    </div>
  );
}

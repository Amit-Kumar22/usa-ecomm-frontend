'use client';

import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { BLOG_LIMITS } from '../../../lib/admin-blog';
import styles from './blog.module.css';

export default function BlogCoverImage({ value, error, disabled, onChange }: {
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (url: string) => void;
}) {
  // The preview follows typing with a short delay, so half-typed addresses are not requested.
  const [url, setUrl] = useState(value.trim());
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => { setUrl(value.trim()); setFailed(false); }, 400);
    return () => clearTimeout(timer);
  }, [value]);
  const usable = /^https?:\/\/\S+$/.test(url);

  return (
    <div className="panel">
      <h3 className={styles.sectionTitle}>Cover image</h3>
      <div className={styles.cover}>
        {usable && !failed
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={url} alt="Cover preview" onError={() => setFailed(true)} />
          : (
            <span role="status">
              <ImageOff size={20} aria-hidden="true" />
              {!url ? 'No cover image' : failed ? 'This image could not be loaded. Check the URL.' : 'Not a valid image URL'}
            </span>
          )}
      </div>
      <label className="field">
        Cover image URL
        <input
          type="url"
          value={value}
          maxLength={BLOG_LIMITS.coverImageUrl}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://…/thekua.webp"
          aria-invalid={Boolean(error)}
        />
        {error && <span className="field-error">{error}</span>}
      </label>
      <p className={styles.hint}>Paste an image address, for example one copied from the Media library.</p>
    </div>
  );
}

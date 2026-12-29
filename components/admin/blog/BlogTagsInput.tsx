'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { BLOG_LIMITS } from '../../../lib/admin-blog';
import styles from './blog.module.css';

export default function BlogTagsInput({ value, error, disabled, onChange }: {
  value: string[];
  error?: string;
  disabled: boolean;
  onChange: (tags: string[]) => void;
}) {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const full = value.length >= BLOG_LIMITS.tags;

  const add = () => {
    const tag = text.trim();
    if (!tag) return;
    if (value.some((item) => item.toLowerCase() === tag.toLowerCase())) {
      setNote(`“${tag}” is already added.`);
      return;
    }
    onChange([...value, tag]);
    setText('');
    setNote('');
  };

  return (
    <div className="panel">
      <h3 className={styles.sectionTitle}>Tags <small>{value.length}/{BLOG_LIMITS.tags}</small></h3>
      {value.length > 0 && (
        <ul className={styles.tags}>
          {value.map((tag) => (
            <li key={tag}>
              {tag}
              <button type="button" onClick={() => onChange(value.filter((item) => item !== tag))} disabled={disabled} aria-label={`Remove tag ${tag}`}><X size={12} /></button>
            </li>
          ))}
        </ul>
      )}
      <label className="field">
        Add a tag
        <input
          value={text}
          maxLength={BLOG_LIMITS.tag}
          disabled={disabled || full}
          onChange={(e) => { setText(e.target.value); setNote(''); }}
          onKeyDown={(e) => {
            if ((e.key !== 'Enter' && e.key !== ',') || e.nativeEvent.isComposing) return;
            e.preventDefault();
            add();
          }}
          // A tag typed but not confirmed is still kept when the post is saved.
          onBlur={add}
          placeholder={full ? 'Tag limit reached' : 'e.g. chhath, then Enter'}
        />
        {(note || error) && <span className="field-error" role="alert">{note || error}</span>}
      </label>
    </div>
  );
}

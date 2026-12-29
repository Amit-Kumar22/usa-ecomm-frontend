'use client';

import { useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { BLOG_LIMITS, type BlogFormErrors, type BlogFormValues } from '../../../lib/admin-blog';
import styles from './blog.module.css';

type RecipeValues = Pick<BlogFormValues, 'prepMinutes' | 'cookMinutes' | 'servings' | 'ingredients'>;

const NUMBERS = [
  { key: 'prepMinutes', label: 'Preparation time (min)', min: 0, max: BLOG_LIMITS.minutes },
  { key: 'cookMinutes', label: 'Cooking time (min)', min: 0, max: BLOG_LIMITS.minutes },
  { key: 'servings', label: 'Servings', min: 1, max: BLOG_LIMITS.servings },
] as const;

export default function BlogRecipeFields({ values, errors, disabled, onChange }: {
  values: RecipeValues;
  errors: BlogFormErrors;
  disabled: boolean;
  onChange: (change: Partial<RecipeValues>) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const { ingredients } = values;
  const full = ingredients.length >= BLOG_LIMITS.ingredients;

  const insertAfter = (index: number) => {
    if (full) return;
    onChange({ ingredients: [...ingredients.slice(0, index + 1), '', ...ingredients.slice(index + 1)] });
    requestAnimationFrame(() => listRef.current?.querySelectorAll('input')[index + 1]?.focus());
  };

  return (
    <div className="panel">
      <h3 className={styles.sectionTitle}>Recipe details</h3>
      <div className={styles.grid3}>
        {NUMBERS.map(({ key, label, min, max }) => (
          <label className="field" key={key}>
            {label}
            <input
              type="number"
              inputMode="numeric"
              min={min}
              max={max}
              step={1}
              value={values[key]}
              disabled={disabled}
              onChange={(e) => onChange({ [key]: e.target.value })}
              aria-invalid={Boolean(errors[key])}
            />
            {errors[key] && <span className="field-error">{errors[key]}</span>}
          </label>
        ))}
      </div>
      <h4 className={styles.subTitle}>Ingredients <small>one per line</small></h4>
      <ol className={styles.ingredients} ref={listRef}>
        {ingredients.map((item, index) => (
          <li key={index}>
            <input
              value={item}
              maxLength={BLOG_LIMITS.ingredient}
              disabled={disabled}
              placeholder="e.g. 2 cups wheat flour"
              aria-label={`Ingredient ${index + 1}`}
              onChange={(e) => onChange({ ingredients: ingredients.map((old, i) => (i === index ? e.target.value : old)) })}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                insertAfter(index);
              }}
            />
            <button
              type="button"
              className="icon-btn danger"
              disabled={disabled || (ingredients.length === 1 && !item)}
              onClick={() => onChange({ ingredients: ingredients.length === 1 ? [''] : ingredients.filter((_, i) => i !== index) })}
              aria-label={`Remove ingredient ${index + 1}`}
            >
              <Trash2 size={13} />
            </button>
          </li>
        ))}
      </ol>
      {errors.ingredients && <span className="field-error">{errors.ingredients}</span>}
      <button type="button" className="btn ghost small" disabled={disabled || full} onClick={() => insertAfter(ingredients.length - 1)}>
        <Plus size={13} /> Add ingredient
      </button>
    </div>
  );
}

'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LayoutGrid, Search, ShoppingBag, SpellCheck } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { categoryHref, stockLabel } from '../../lib/catalog';
import { publicProductService } from '../../services/public/public-product.service';
import type { SearchSuggestions } from '../../types/search.types';

const DEBOUNCE_MS = 250;
const LIMIT = 5;
/** The API rejects longer searches. */
const MAX_LENGTH = 100;

const searchHref = (term: string) => `/shop?q=${encodeURIComponent(term)}`;

function isEmpty(data: SearchSuggestions): boolean {
  return !data.correctedQuery && !data.completions.length && !data.categories.length && !data.products.length;
}

/** The completion with the part already typed in normal weight and the rest in bold. */
function Completion({ text, typed }: { text: string; typed: string }) {
  if (!text.toLowerCase().startsWith(typed.toLowerCase())) return <b>{text}</b>;
  return <>{text.slice(0, typed.length)}<b>{text.slice(typed.length)}</b></>;
}

interface HeaderSearchProps {
  initialQuery: string;
  /** Pages with their own search handling, such as the product listing. */
  onSubmit?: (q: string) => void;
}

/** Header search box with live suggestions (GET /public/catalog/suggest). */
export default function HeaderSearch({ initialQuery, onSubmit }: HeaderSearchProps) {
  const router = useRouter();
  const { format } = useCurrency();
  const listId = useId();
  const [query, setQuery] = useState(initialQuery);
  /** What the shopper typed and wants suggestions for; '' when the text was set by the page or a click. */
  const [typed, setTyped] = useState('');
  const [data, setData] = useState<SearchSuggestions | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!typed) {
      setData(null);
      setLoading(false);
      return;
    }
    // Typing on aborts the older request, so a slow answer can never replace a newer one.
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      publicProductService
        .suggest(typed, LIMIT, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          setData(result);
          setActive(-1);
          setLoading(false);
        })
        .catch(() => {
          // Suggestions are optional: hide them and leave the search itself working.
          if (controller.signal.aborted) return;
          setData(null);
          setLoading(false);
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [typed]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!formRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const shown = data && !isEmpty(data) ? data : null;
  const visible = open && Boolean(typed) && (Boolean(shown) || loading);

  // One flat list drives the arrow keys; `search` fills the box, the rest only navigate.
  const options: { href: string; search?: string }[] = shown
    ? [
        ...(shown.correctedQuery ? [{ href: searchHref(shown.correctedQuery), search: shown.correctedQuery }] : []),
        ...shown.completions.map((term) => ({ href: searchHref(term), search: term })),
        ...shown.categories.map((category) => ({ href: categoryHref(category.slug) })),
        ...shown.products.map((product) => ({ href: `/products/${encodeURIComponent(product.slug)}` })),
      ]
    : [];

  const finish = (text?: string) => {
    if (text !== undefined) setQuery(text);
    setTyped('');
    setOpen(false);
    setActive(-1);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const option = visible ? options[active] : undefined;
    if (option) {
      finish(option.search);
      router.push(option.href);
      return;
    }
    const term = query.trim();
    finish();
    inputRef.current?.blur();
    if (onSubmit) onSubmit(term);
    else router.push(term ? searchHref(term) : '/shop');
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape' && visible) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!options.length) return;
      e.preventDefault();
      if (!visible) { setOpen(true); return; }
      // -1 is the text box itself, so the arrows pass through it when they wrap.
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const next = ((active + 1 + step + options.length + 1) % (options.length + 1)) - 1;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  let index = -1;
  const option = (key: string, className: string, children: React.ReactNode) => {
    index += 1;
    const at = index;
    const { href, search } = options[at];
    return (
      <Link
        key={key}
        id={`${listId}-${at}`}
        role="option"
        aria-selected={active === at}
        tabIndex={-1}
        prefetch={false}
        href={href}
        className={`hs-option ${className}${active === at ? ' is-active' : ''}`}
        onMouseMove={() => { if (active !== at) setActive(at); }}
        onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) finish(search); }}
      >
        {children}
      </Link>
    );
  };

  return (
    <form
      ref={formRef}
      className="search hs"
      role="search"
      onSubmit={submit}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}
    >
      <Search size={17} />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setTyped(e.target.value.trim());
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search for thekua, khaja..."
        aria-label="Search authentic Bihari foods"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={visible ? listId : undefined}
        aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={MAX_LENGTH}
      />
      {loading && open && <span className="hs-spinner" role="status" aria-label="Loading suggestions" />}

      {visible && (
        // Keeps focus in the text box while an option is pressed.
        <div className="hs-panel" id={listId} role="listbox" aria-label="Search suggestions" onMouseDown={(e) => e.preventDefault()}>
          {!shown ? (
            <div className="hs-skeletons" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div className="hs-skeleton" key={i}>
                  <span className="skeleton" />
                  <span><span className="skeleton" /><span className="skeleton" /></span>
                </div>
              ))}
            </div>
          ) : (
            <>
              {shown.correctedQuery && option('corrected', 'hs-corrected', (
                <><SpellCheck size={16} aria-hidden="true" /><span>Did you mean <b>&ldquo;{shown.correctedQuery}&rdquo;</b>?</span></>
              ))}
              {shown.completions.length > 0 && (
                <div className="hs-group" role="group" aria-label="Suggestions">
                  <p className="hs-title" aria-hidden="true">Suggestions</p>
                  {shown.completions.map((term) => option(`t-${term}`, '', (
                    <><Search size={15} aria-hidden="true" /><span className="hs-text"><Completion text={term} typed={typed} /></span></>
                  )))}
                </div>
              )}
              {shown.categories.length > 0 && (
                <div className="hs-group" role="group" aria-label="Categories">
                  <p className="hs-title" aria-hidden="true">Categories</p>
                  {shown.categories.map((category) => option(`c-${category.slug}`, '', (
                    <><LayoutGrid size={15} aria-hidden="true" /><span className="hs-text">{category.name}</span></>
                  )))}
                </div>
              )}
              {shown.products.length > 0 && (
                <div className="hs-group" role="group" aria-label="Products">
                  <p className="hs-title" aria-hidden="true">Products</p>
                  {shown.products.map((product) => option(`p-${product.slug}`, 'hs-product', (
                    <>
                      <span className="hs-thumb">
                        {product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" /> : <ShoppingBag size={17} aria-hidden="true" />}
                      </span>
                      <span className="hs-product-info">
                        <span className="hs-name">{product.name}</span>
                        {stockLabel(product.stockStatus) && (
                          <span className={`hs-stock is-${String(product.stockStatus).toLowerCase().replace(/_/g, '-')}`}>{stockLabel(product.stockStatus)}</span>
                        )}
                      </span>
                      {product.price && <b className="hs-price">{format(product.price)}</b>}
                    </>
                  )))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </form>
  );
}

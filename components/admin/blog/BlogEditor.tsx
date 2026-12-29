'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CalendarClock, RefreshCw, Save, Send } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { slugifyComboName } from '../../../lib/admin-combos';
import {
  BLOG_LIMITS, EMPTY_BLOG_FORM, blogError, blogNotice, blogToForm, buildBlogRequest, isScheduled, willSchedule,
  type BlogFormErrors, type BlogFormValues,
} from '../../../lib/admin-blog';
import { adminBlogService } from '../../../services/admin/admin-blog.service';
import type { BlogPost, BlogPostKind, BlogPostStatus } from '../../../types/blog.types';
import MarkdownEditor from '../pages/MarkdownEditor';
import BlogAccessBlocked from './BlogAccessBlocked';
import BlogCoverImage from './BlogCoverImage';
import BlogProductPicker from './BlogProductPicker';
import BlogPublishPanel from './BlogPublishPanel';
import BlogRecipeFields from './BlogRecipeFields';
import BlogSeoSettings from './BlogSeoSettings';
import BlogStatusBadge from './BlogStatusBadge';
import BlogTagsInput from './BlogTagsInput';
import { useUnsavedGuard } from './useUnsavedGuard';
import styles from './blog.module.css';

const LIST_PATH = '/admin/blog';

/** Creates a post, or edits the one with `postId`. */
export default function BlogEditor({ postId }: { postId?: string }) {
  const router = useRouter();
  const { accessToken } = useAuth();
  // A renewed token must not reload the post over unsaved edits, so loading reads it from here.
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  const signedIn = Boolean(accessToken);

  const [saved, setSaved] = useState<BlogPost | null>(null);
  const [values, setValues] = useState<BlogFormValues>(EMPTY_BLOG_FORM);
  const [baseline, setBaseline] = useState(() => JSON.stringify(EMPTY_BLOG_FORM));
  const [errors, setErrors] = useState<BlogFormErrors>({});
  /** New posts: the slug follows the title until it is typed by hand. */
  const [slugEdited, setSlugEdited] = useState(false);
  const [loading, setLoading] = useState(Boolean(postId));
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [blocked, setBlocked] = useState<401 | 403 | null>(null);
  const [saving, setSaving] = useState(false);
  // Blocks a second request from a fast double click, before `saving` re-renders.
  const savingRef = useRef(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!postId || !signedIn) return;
    setLoading(true);
    setLoadError('');
    try {
      const post = await adminBlogService.get(postId, tokenRef.current, signal);
      if (signal?.aborted) return;
      const form = blogToForm(post);
      setSaved(post);
      setValues(form);
      setBaseline(JSON.stringify(form));
      setLoading(false);
    } catch (err) {
      if (signal?.aborted) return;
      const { message, status } = blogError(err, 'Could not load this post.');
      if (status === 401 || status === 403) setBlocked(status);
      setLoadError(message);
      setLoading(false);
    }
  }, [postId, signedIn]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const dirty = !loading && !loadError && JSON.stringify(values) !== baseline;
  const { leave, dialog } = useUnsavedGuard(dirty, LIST_PATH);

  const change = (next: Partial<BlogFormValues>) => {
    setValues((current) => ({ ...current, ...next }));
    setErrors((current) => {
      const rest = { ...current };
      for (const key of Object.keys(next)) delete rest[key as keyof BlogFormValues];
      return rest;
    });
  };
  const changeTitle = (title: string) => change(postId || slugEdited ? { title } : { title, slug: slugifyComboName(title) });
  const changeSlug = (slug: string) => {
    // Clearing the slug of a new post lets it follow the title again.
    setSlugEdited(slug !== '');
    change({ slug: slug.toLowerCase().replace(/\s+/g, '-') });
  };

  const fail = (message: string, fields: BlogFormErrors) => {
    setSaveError(message);
    setErrors(fields);
    requestAnimationFrame(() => alertRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };

  const save = async (status: BlogPostStatus) => {
    if (savingRef.current || !accessToken) return;
    const form = { ...values, status };
    const { errors: found, payload } = buildBlogRequest(form, saved?.publishedAt);
    if (!payload) {
      fail('Please correct the highlighted fields.', found);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    setErrors({});
    try {
      const post = postId
        ? await adminBlogService.update(postId, payload, accessToken)
        : await adminBlogService.create(payload, accessToken);
      const outcome = status === 'DRAFT' ? 'saved as a draft' : isScheduled(post) ? 'scheduled' : saved?.status === 'PUBLISHED' ? 'updated' : 'published';
      blogNotice.set(`“${payload.title}” ${outcome}.`);
      setBaseline(JSON.stringify(values));
      // The form stays locked until the listing, which reloads, replaces it.
      router.push(LIST_PATH);
    } catch (err) {
      const { message, fields } = blogError(err, 'Could not save this post.', values.products);
      fail(`${message} Your changes are still here.`, fields);
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (blocked) return <BlogAccessBlocked status={blocked} />;
  if (loadError) {
    return (
      <div className="auth-error cms-inline-error" role="alert">
        <span>{loadError}</span>
        <span className="cms-header-actions">
          <button type="button" className="btn ghost small" onClick={leave}>Back to blog posts</button>
          <button type="button" className="btn ghost small" onClick={() => void load()}><RefreshCw size={13} /> Try again</button>
        </span>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="cms-editor-grid" role="status" aria-label="Loading post">
        <div className="panel"><div className="skeleton" style={{ height: 420, borderRadius: 8 }} /></div>
        <div className="panel"><div className="skeleton" style={{ height: 220, borderRadius: 8 }} /></div>
      </div>
    );
  }

  const scheduling = willSchedule(values, saved?.publishedAt);
  const live = saved?.status === 'PUBLISHED';
  const primary = values.status === 'DRAFT'
    ? { label: live ? 'Unpublish and save draft' : 'Save draft', icon: <Save size={14} /> }
    : scheduling
      ? { label: 'Schedule post', icon: <CalendarClock size={14} /> }
      : live ? { label: 'Save changes', icon: <Save size={14} /> } : { label: 'Publish now', icon: <Send size={14} /> };

  return (
    <div className={styles.editor}>
      <div className="cms-header">
        <div>
          <h1 className="page-title">{postId ? 'Edit blog post' : 'Add new blog post'}</h1>
          <div className="cms-breadcrumb">
            {saved ? <><BlogStatusBadge post={saved} /> <span>{saved.title}</span></> : <span>Fields marked * are required.</span>}
            {dirty && <span className="badge saffron">Unsaved changes</span>}
          </div>
        </div>
      </div>

      {saveError && <div className={`auth-error ${styles.alert}`} role="alert" ref={alertRef}><AlertCircle size={15} /> <span>{saveError}</span></div>}

      <div className="cms-editor-grid">
        <div>
          <div className="panel">
            <h3 className={styles.sectionTitle}>Basic information</h3>
            <div className={styles.grid2}>
              <label className={`field ${styles.wide}`}>
                Blog title *
                <input value={values.title} maxLength={BLOG_LIMITS.title} disabled={saving} onChange={(e) => changeTitle(e.target.value)} placeholder="Thekua, the Chhath Puja sweet" aria-invalid={Boolean(errors.title)} />
                {errors.title && <span className="field-error">{errors.title}</span>}
              </label>
              <label className="field">
                Slug
                <input value={values.slug} maxLength={BLOG_LIMITS.slug} disabled={saving} onChange={(e) => changeSlug(e.target.value)} placeholder={postId ? 'Blank keeps the current slug' : 'Made from the title'} aria-invalid={Boolean(errors.slug)} />
                {errors.slug && <span className="field-error">{errors.slug}</span>}
              </label>
              <label className="field">
                Author name
                <input value={values.authorName} maxLength={BLOG_LIMITS.authorName} disabled={saving} onChange={(e) => change({ authorName: e.target.value })} aria-invalid={Boolean(errors.authorName)} />
                {errors.authorName && <span className="field-error">{errors.authorName}</span>}
              </label>
              <label className="field">
                Blog type *
                <select value={values.kind} disabled={saving} onChange={(e) => change({ kind: e.target.value as BlogPostKind })}>
                  <option value="ARTICLE">Article</option>
                  <option value="RECIPE">Recipe</option>
                </select>
              </label>
              <label className={`field ${styles.wide}`}>
                <span className={styles.labelRow}>Short excerpt <small>{values.excerpt.length}/{BLOG_LIMITS.excerpt}</small></span>
                <textarea rows={2} value={values.excerpt} maxLength={BLOG_LIMITS.excerpt} disabled={saving} onChange={(e) => change({ excerpt: e.target.value })} placeholder="Shown on blog cards and in search results" aria-invalid={Boolean(errors.excerpt)} />
                {errors.excerpt && <span className="field-error">{errors.excerpt}</span>}
              </label>
            </div>
          </div>

          <div className="panel">
            <h3 className={styles.sectionTitle}>Content *</h3>
            <MarkdownEditor
              value={values.body}
              onChange={(body) => change({ body })}
              disabled={saving}
              maxLength={BLOG_LIMITS.body}
              placeholder={'Write your post in Markdown...\n\n## Why thekua\n\nEvery Chhath, kitchens in Bihar...'}
              codeBlock
              rawPreview
            />
            {errors.body && <span className="field-error">{errors.body}</span>}
          </div>

          {values.kind === 'RECIPE' && <BlogRecipeFields values={values} errors={errors} disabled={saving} onChange={change} />}
          <BlogProductPicker token={accessToken} value={values.products} error={errors.products} disabled={saving} editing={Boolean(postId)} onChange={(products) => change({ products })} />
          <BlogSeoSettings values={values} errors={errors} disabled={saving} onChange={change} onSlugChange={changeSlug} />
        </div>

        <aside>
          <BlogPublishPanel values={values} saved={saved} error={errors.publishAt} disabled={saving} onChange={change} />
          <BlogCoverImage value={values.coverImageUrl} error={errors.coverImageUrl} disabled={saving} onChange={(coverImageUrl) => change({ coverImageUrl })} />
          <BlogTagsInput value={values.tags} error={errors.tags} disabled={saving} onChange={(tags) => change({ tags })} />
        </aside>
      </div>

      <div className={styles.actions}>
        <button type="button" className="btn ghost" onClick={leave} disabled={saving}>Cancel</button>
        {values.status === 'PUBLISHED' && !live && (
          <button type="button" className="btn ghost" onClick={() => void save('DRAFT')} disabled={saving}><Save size={14} /> Save draft</button>
        )}
        <button type="button" className="btn primary" onClick={() => void save(values.status)} disabled={saving}>
          {saving ? 'Saving...' : <>{primary.icon} {primary.label}</>}
        </button>
      </div>
      {dialog}
    </div>
  );
}

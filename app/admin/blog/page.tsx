'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Plus, RefreshCw, Search, X } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import BlogAccessBlocked from '../../../components/admin/blog/BlogAccessBlocked';
import BlogPreviewModal from '../../../components/admin/blog/BlogPreviewModal';
import BlogTable from '../../../components/admin/blog/BlogTable';
import DeleteBlogDialog from '../../../components/admin/blog/DeleteBlogDialog';
import { useCmsToast } from '../../../components/admin/pages/cmsShared';
import { useAuth } from '../../../context/AuthContext';
import { BLOG_SORT_OPTIONS, DEFAULT_BLOG_SORT, blogError, blogNotice } from '../../../lib/admin-blog';
import { adminBlogService } from '../../../services/admin/admin-blog.service';
import type { BlogPostKind, BlogPostStatus, BlogPostSummary } from '../../../types/blog.types';

export default function AdminBlogPage() {
  return <AdminLayout><BlogPostsInner /></AdminLayout>;
}

/**
 * The list response has no updatedAt, so it is read from each visible post's detail,
 * a few at a time.
 */
function useUpdatedDates(posts: BlogPostSummary[], token: string | null) {
  const [dates, setDates] = useState<Record<string, string | null>>({});
  useEffect(() => {
    setDates({});
    if (!token || posts.length === 0) return;
    const controller = new AbortController();
    const queue = posts.map((post) => post.publicId);
    const worker = async () => {
      for (let id = queue.shift(); id && !controller.signal.aborted; id = queue.shift()) {
        const postId = id;
        const date = await adminBlogService.get(postId, token, controller.signal)
          .then((post) => post.updatedAt ?? null)
          .catch(() => null);
        if (!controller.signal.aborted) setDates((current) => ({ ...current, [postId]: date }));
      }
    };
    for (let i = 0; i < 4; i += 1) void worker();
    return () => controller.abort();
  }, [posts, token]);
  return dates;
}

function BlogPostsInner() {
  const { accessToken } = useAuth();
  const { showToast, toastNode } = useCmsToast();
  const [posts, setPosts] = useState<BlogPostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState<401 | 403 | null>(null);

  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<BlogPostKind | ''>('');
  const [status, setStatus] = useState<BlogPostStatus | ''>('');
  const [sort, setSort] = useState(DEFAULT_BLOG_SORT);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [viewId, setViewId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BlogPostSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const [deleteError, setDeleteError] = useState('');
  const updatedAt = useUpdatedDates(posts, accessToken);

  // Confirmation left by the editor. Deferred so a development double mount does not lose it.
  useEffect(() => {
    const timer = setTimeout(() => {
      const message = blogNotice.take();
      if (message) showToast('success', message);
    }, 0);
    return () => clearTimeout(timer);
  }, [showToast]);

  useEffect(() => {
    const next = query.trim();
    if (next === search) return;
    const timer = setTimeout(() => { setSearch(next); setPage(0); }, 350);
    return () => clearTimeout(timer);
  }, [query, search]);

  /** Only the newest request may fill the table. */
  const seqRef = useRef(0);
  const load = useCallback(async () => {
    if (!accessToken) return;
    const seq = ++seqRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await adminBlogService.list({ q: search, kind, status, page, size, sort }, accessToken);
      if (seq !== seqRef.current) return;
      setPosts(res.content);
      setTotalElements(res.totalElements ?? res.content.length);
      setTotalPages(res.totalPages ?? 0);
      // Past the end, e.g. after deleting the last post on the last page.
      if (page > 0 && page >= (res.totalPages ?? 0)) setPage(Math.max(0, (res.totalPages ?? 0) - 1));
    } catch (err) {
      if (seq !== seqRef.current) return;
      const failure = blogError(err, 'Could not load blog posts.');
      if (failure.status === 401 || failure.status === 403) setBlocked(failure.status);
      setPosts([]);
      setTotalElements(0);
      setTotalPages(0);
      setError(failure.message);
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [accessToken, search, kind, status, page, size, sort]);

  useEffect(() => { void load(); }, [load]);

  const confirmDelete = async () => {
    if (!deleteTarget || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminBlogService.remove(deleteTarget.publicId, accessToken);
      showToast('success', `“${deleteTarget.title}” deleted.`);
      setDeleteTarget(null);
      void load();
    } catch (err) {
      setDeleteError(blogError(err, 'Could not delete this post.').message);
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  const filtered = Boolean(query || kind || status || sort !== DEFAULT_BLOG_SORT);
  const clear = () => { setQuery(''); setSearch(''); setKind(''); setStatus(''); setSort(DEFAULT_BLOG_SORT); setPage(0); };

  if (blocked) return <BlogAccessBlocked status={blocked} />;

  return (
    <>
      <div className="combo-page-head">
        <div>
          <h1 className="page-title">Blog management</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Write, schedule and publish articles and recipes.</p>
        </div>
        <div className="combo-page-actions">
          <button type="button" className="btn ghost" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <Link href="/admin/blog/new" className="btn primary"><Plus size={16} /> Add new blog</Link>
        </div>
      </div>

      {error && (
        <div className="auth-error combo-page-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={() => void load()}>Retry</button>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>Blog posts ({totalElements})</h3>
          <div className="panel-actions combo-filters">
            <div className="cms-search">
              <Search size={14} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title..." aria-label="Search by title" />
            </div>
            <select value={kind} onChange={(e) => { setKind(e.target.value as BlogPostKind | ''); setPage(0); }} aria-label="Filter by type">
              <option value="">All types</option>
              <option value="ARTICLE">Articles</option>
              <option value="RECIPE">Recipes</option>
            </select>
            <select value={status} onChange={(e) => { setStatus(e.target.value as BlogPostStatus | ''); setPage(0); }} aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
            </select>
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(0); }} aria-label="Sort posts">
              {BLOG_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            {filtered && <button type="button" className="btn ghost small" onClick={clear}><X size={14} /> Clear filters</button>}
          </div>
        </div>

        <BlogTable
          posts={posts}
          updatedAt={updatedAt}
          loading={loading}
          emptyText={error ? 'Blog posts could not be loaded.' : filtered ? 'No posts match your filters.' : 'No blog posts yet. Add your first one.'}
          page={page}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onSizeChange={(n) => { setSize(n); setPage(0); }}
          onView={(post) => setViewId(post.publicId)}
          onDelete={(post) => { setDeleteError(''); setDeleteTarget(post); }}
        />
      </div>

      <BlogPreviewModal postId={viewId} token={accessToken} onClose={() => setViewId(null)} />
      <DeleteBlogDialog post={deleteTarget} deleting={deleting} error={deleteError} onCancel={() => setDeleteTarget(null)} onConfirm={() => void confirmDelete()} />
      {toastNode}
    </>
  );
}

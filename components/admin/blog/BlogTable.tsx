'use client';

import Link from 'next/link';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, Edit3, ImageOff, Trash2 } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import { formatCmsDate } from '../pages/cmsShared';
import type { BlogPostSummary } from '../../../types/blog.types';
import BlogStatusBadge, { BlogKindBadge } from './BlogStatusBadge';
import styles from './blog.module.css';

const COLUMNS = 9;

export default function BlogTable({
  posts, updatedAt, loading, emptyText, page, size, totalElements, totalPages,
  onPageChange, onSizeChange, onView, onDelete,
}: {
  posts: BlogPostSummary[];
  /** Post id → last update; null when it could not be read, missing while loading. */
  updatedAt: Record<string, string | null>;
  loading: boolean;
  emptyText: string;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (post: BlogPostSummary) => void;
  onDelete: (post: BlogPostSummary) => void;
}) {
  return (
    <>
      <div className="table-wrap" aria-busy={loading}>
        <table className={`data-table ${styles.table}`}>
          <thead>
            <tr>
              <th>Cover</th>
              <th>Title</th>
              <th>Slug</th>
              <th>Type</th>
              <th>Author</th>
              <th>Status</th>
              <th>Published</th>
              <th>Last updated</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && posts.length === 0 ? (
              <tr><td colSpan={COLUMNS} className="muted combo-table-state">Loading blog posts…</td></tr>
            ) : posts.length === 0 ? (
              <tr><td colSpan={COLUMNS} className="muted combo-table-state">{emptyText}</td></tr>
            ) : posts.map((post) => {
              const editHref = `/admin/blog/${encodeURIComponent(post.publicId)}`;
              const updated = updatedAt[post.publicId];
              return (
                <tr key={post.publicId}>
                  <td>
                    {post.coverImageUrl
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={post.coverImageUrl} alt="" className="combo-thumb" loading="lazy" />
                      : <span className="combo-thumb combo-thumb-empty"><ImageOff size={14} /></span>}
                  </td>
                  <td className={styles.titleCell}><Link href={editHref}>{post.title}</Link></td>
                  <td className={styles.slugCell}>{post.slug || '—'}</td>
                  <td><BlogKindBadge kind={post.kind} /></td>
                  <td>{post.authorName || '—'}</td>
                  <td><BlogStatusBadge post={post} /></td>
                  <td>{formatCmsDate(post.publishedAt)}</td>
                  <td>{updated === undefined ? <span className="muted">…</span> : formatCmsDate(updated)}</td>
                  <td>
                    <AdminRowActions
                      view={{ onClick: () => onView(post), title: `View ${post.title}` }}
                      menuLabel={`More actions for ${post.title}`}
                      items={[
                        { label: 'Edit post', icon: <Edit3 size={14} />, href: editHref },
                        { label: 'Delete post', icon: <Trash2 size={14} />, onClick: () => onDelete(post), danger: true },
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="combo-pager">
        <div><PageSummary loading={loading} total={totalElements}>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</PageSummary></div>
        <div className="combo-pager-controls">
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Rows per page">
            {[10, 20, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}>
            <ChevronLeft size={14} /> Prev
          </button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}

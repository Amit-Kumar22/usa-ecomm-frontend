'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Edit3, X } from 'lucide-react';
import MarkdownRenderer from '../../common/MarkdownRenderer';
import { formatCmsDate } from '../pages/cmsShared';
import { blogError } from '../../../lib/admin-blog';
import { adminBlogService } from '../../../services/admin/admin-blog.service';
import type { BlogPost } from '../../../types/blog.types';
import BlogStatusBadge, { BlogKindBadge } from './BlogStatusBadge';
import styles from './blog.module.css';

/** Read-only view of one post, drafts included. */
export default function BlogPreviewModal({ postId, token, onClose }: {
  postId: string | null;
  token: string | null;
  onClose: () => void;
}) {
  const [post, setPost] = useState<BlogPost | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setPost(null);
    setError('');
    if (!postId || !token) return;
    const controller = new AbortController();
    adminBlogService.get(postId, token, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setPost(data); })
      .catch((err: unknown) => { if (!controller.signal.aborted) setError(blogError(err, 'Could not load this post.').message); });
    return () => controller.abort();
  }, [postId, token]);

  if (!postId) return null;
  const facts: [string, React.ReactNode][] = post ? [
    ['Slug', <code key="slug" className="cms-slug">{post.slug}</code>],
    ['Author', post.authorName || '—'],
    ['Published', formatCmsDate(post.publishedAt)],
    ['Last updated', formatCmsDate(post.updatedAt)],
    ...(post.kind === 'RECIPE' ? [
      ['Prep / cook', `${post.prepMinutes ?? '—'} / ${post.cookMinutes ?? '—'} min`],
      ['Servings', post.servings ?? '—'],
    ] as [string, React.ReactNode][] : []),
    ['Tags', post.tags?.join(', ') || '—'],
    ['Products', post.products?.map((product) => product.name).join(', ') || '—'],
    ['SEO title', post.seoTitle || '—'],
    ['SEO description', post.seoDescription || '—'],
  ] : [];

  return (
    <div className="modal-backdrop">
      <div className="modal cms-view-modal" role="dialog" aria-modal="true" aria-label={post?.title || 'View blog post'}>
        <div className="cms-view-head">
          <div className="cms-view-title">
            <h3>{post?.title || 'View blog post'}</h3>
            {post && <><BlogKindBadge kind={post.kind} /><BlogStatusBadge post={post} /></>}
          </div>
          <div className="cms-view-head-actions">
            {post && <Link href={`/admin/blog/${encodeURIComponent(post.publicId)}`} className="btn ghost small"><Edit3 size={13} /> Edit</Link>}
            <button data-modal-close type="button" className="icon-btn cms-view-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
          </div>
        </div>
        {error ? <div className="auth-error" role="alert">{error}</div> : !post ? (
          <div className="muted combo-table-state">Loading post…</div>
        ) : (
          <>
            <dl className="cms-view-meta">
              {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <div className="cms-view-canvas">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {post.coverImageUrl && <img src={post.coverImageUrl} alt="" className={styles.viewCover} />}
              {post.excerpt && <p className="muted">{post.excerpt}</p>}
              {post.kind === 'RECIPE' && (post.ingredients?.length ?? 0) > 0 && (
                <><h4>Ingredients</h4><ul>{post.ingredients!.map((item, index) => <li key={index}>{item}</li>)}</ul></>
              )}
              <MarkdownRenderer content={post.body ?? ''} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

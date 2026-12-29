import type { BlogPostSummary } from '../../../types/blog.types';

export default function DeleteBlogDialog({ post, deleting, error, onCancel, onConfirm }: {
  post: BlogPostSummary | null;
  deleting: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!post) return null;
  return (
    <div className="modal-backdrop">
      <div className="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="delete-blog-title">
        <h3 id="delete-blog-title">Delete blog post?</h3>
        <p className="muted" style={{ marginBottom: 12, overflowWrap: 'anywhere' }}>
          <strong>“{post.title}”</strong> will be removed from the shop at once. This cannot be undone.
        </p>
        {error && <div className="auth-error" role="alert" style={{ marginBottom: 12, textAlign: 'left' }}>{error}</div>}
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost" onClick={onCancel} disabled={deleting}>Cancel</button>
          <button type="button" className="btn" style={{ background: '#b42318', color: '#fff' }} onClick={onConfirm} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete post'}
          </button>
        </div>
      </div>
    </div>
  );
}

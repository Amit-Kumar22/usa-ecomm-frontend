'use client';

import React from 'react';

interface PublishConfirmModalProps {
  open: boolean;
  title: string;
  targetPublished: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function PublishConfirmModal({
  open,
  title,
  targetPublished,
  busy,
  onCancel,
  onConfirm,
}: PublishConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={() => !busy && onCancel()}>
      <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
        <h3>{targetPublished ? 'Publish page?' : 'Unpublish page?'}</h3>
        <p className="muted" style={{ marginBottom: 14 }}>
          {targetPublished ? (
            <>
              Publishing <strong>“{title}”</strong> will make it immediately visible on the public website and footer.
            </>
          ) : (
            <>
              Unpublishing <strong>“{title}”</strong> will make it unpublished and remove it from the public website and footer.
            </>
          )}
        </p>
        <div className="btn-row">
          <button data-modal-close
            type="button"
            className="btn ghost"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className={targetPublished ? 'btn primary' : 'btn'}
            style={
              targetPublished
                ? undefined
                : { background: '#9a6210', color: '#fff' }
            }
            onClick={onConfirm}
            disabled={busy}
          >
            {busy
              ? targetPublished
                ? 'Publishing...'
                : 'Unpublishing...'
              : targetPublished
                ? 'Confirm Publish'
                : 'Confirm Unpublish'}
          </button>
        </div>
      </div>
    </div>
  );
}

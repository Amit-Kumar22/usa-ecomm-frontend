'use client';

import React, { useState } from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import MediaUploader from '../../../components/admin/media/MediaUploader';
import { adminMediaService } from '../../../services/admin/admin-media.service';
import type { MediaAsset } from '../../../types/product.types';

function MediaPageInner() {
  const { accessToken } = useAuth();
  const [assetIdInput, setAssetIdInput] = useState('');
  const [fetched, setFetched] = useState<MediaAsset | null>(null);
  const [error, setError] = useState('');
  const [uploadedId, setUploadedId] = useState<string | null>(null);

  const fetchAsset = async () => {
    if (!assetIdInput.trim()) return;
    setError('');
    setFetched(null);
    try {
      const a = await adminMediaService.get(assetIdInput.trim(), accessToken);
      setFetched(a);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch asset');
    }
  };

  return (
    <>
      <div style={{ marginBottom: 18 }}>
        <h1 className="page-title">Media Upload</h1>
        <p className="page-sub" style={{ marginBottom: 0 }}>Upload and verify media assets.</p>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Upload Image</h3></div>
        <MediaUploader token={accessToken} onChange={(id) => setUploadedId(id)} />
        {uploadedId && (
          <div style={{ marginTop: 12, fontSize: 13 }}>
            Last uploaded asset ID: <b>{uploadedId}</b>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Get Media Asset</h3></div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input
            placeholder="Enter asset ID"
            value={assetIdInput}
            onChange={(e) => setAssetIdInput(e.target.value)}
            style={{ flex: 1, border: '1px solid var(--line)', borderRadius: 8, padding: '8px 12px' }}
          />
          <button type="button" className="btn primary small" onClick={fetchAsset}>Fetch</button>
        </div>
        {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
        {fetched && (
          <div>
            {fetched.url && <img src={fetched.url} alt={fetched.publicId} style={{ maxWidth: 240, borderRadius: 8, marginBottom: 8 }} />}
            <div style={{ fontSize: 13 }}>
              <div><b>ID:</b> {fetched.publicId}</div>
              <div><b>Status:</b> {fetched.status}</div>
              <div><b>URL:</b> {fetched.url}</div>
              <div><b>Content Type:</b> {fetched.contentType}</div>
              <div><b>Size:</b> {fetched.sizeBytes} bytes</div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default function AdminMediaPage() {
  return (
    <AdminLayout>
      <MediaPageInner />
    </AdminLayout>
  );
}

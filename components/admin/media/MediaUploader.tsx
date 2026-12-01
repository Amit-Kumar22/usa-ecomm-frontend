'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Upload, X, RefreshCw } from 'lucide-react';
import { adminMediaService } from '../../../services/admin/admin-media.service';
import type { MediaAsset } from '../../../types/product.types';

interface MediaUploaderProps {
  token: string | null;
  value?: string | null;
  onChange?: (assetId: string | null, asset?: MediaAsset | null) => void;
  disabled?: boolean;
  maxSizeMB?: number;
}

const MAX_SIZE_DEFAULT = 5;

export default function MediaUploader({
  token,
  value,
  onChange,
  disabled = false,
  maxSizeMB = MAX_SIZE_DEFAULT,
}: MediaUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [assetId, setAssetId] = useState<string | null>(value || null);
  const [asset, setAsset] = useState<MediaAsset | null>(null);
  const [status, setStatus] = useState<'IDLE' | 'UPLOADING' | 'READY' | 'FAILED'>(
    value ? 'READY' : 'IDLE',
  );
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [method, setMethod] = useState<'direct' | 'presigned'>('direct');
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!value) return;
    setAssetId(value);
    setStatus('READY');
    adminMediaService
      .get(value, token)
      .then((a) => {
        setAsset(a);
        setPreviewUrl(a.url);
      })
      .catch(() => {});
  }, [value, token]);

  const validateFile = (f: File): string | null => {
    if (!f.type.startsWith('image/')) return 'Only image files are allowed.';
    const maxBytes = maxSizeMB * 1024 * 1024;
    if (f.size > maxBytes) return `File size exceeds ${maxSizeMB} MB.`;
    return null;
  };

  const handleFileSelect = (f: File | null) => {
    if (!f) return;
    const err = validateFile(f);
    if (err) {
      setError(err);
      setStatus('FAILED');
      return;
    }
    if (previewUrl && previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setError('');
    setStatus('IDLE');
    setAssetId(null);
    setAsset(null);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files?.[0] ?? null);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (disabled) return;
    handleFileSelect(e.dataTransfer.files?.[0] ?? null);
  };

  const removeFile = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setError('');
    setStatus('IDLE');
    setAssetId(null);
    setAsset(null);
    setProgress(0);
    onChange?.(null, null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const upload = async () => {
    if (!file || disabled) return;
    setStatus('UPLOADING');
    setError('');
    setProgress(10);

    try {
      let media: MediaAsset | null = null;

      if (method === 'direct') {
        setProgress(30);
        media = await adminMediaService.upload(file, token);
        if (!media?.publicId) throw new Error('Upload succeeded but no asset ID was returned.');
      } else {
        setProgress(20);
        const init = await adminMediaService.presignedUpload(
          {
            contentType: file.type || 'application/octet-stream',
            filename: file.name,
            sizeBytes: file.size,
          },
          token,
        );
        const id = init.assetId || init.publicId || init.asset?.publicId;
        if (!id) throw new Error('Presigned upload init did not return an asset ID.');
        setProgress(40);
        await adminMediaService.uploadToPresigned(init, file);
        media = init.asset || ({ publicId: id, url: init.url || '' } as MediaAsset);
        media.publicId = id;
      }

      const id = media.publicId;
      setProgress(60);
      const completed = await adminMediaService.complete(id, token);
      if (completed?.status && completed.status !== 'READY') {
        throw new Error('Media asset is not READY after verification.');
      }
      setProgress(80);
      const finalAsset = await adminMediaService.get(id, token);
      if (finalAsset.status && finalAsset.status !== 'READY') {
        throw new Error('Media asset is not READY.');
      }

      if (previewUrl && previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
      setFile(null);
      setAsset(finalAsset);
      setAssetId(finalAsset.publicId);
      setPreviewUrl(finalAsset.url);
      setStatus('READY');
      setProgress(100);
      onChange?.(finalAsset.publicId, finalAsset);
    } catch (err: unknown) {
      setStatus('FAILED');
      setError(err instanceof Error ? err.message : 'Upload failed');
      setProgress(0);
    }
  };

  const statusBadge = () => {
    const cls = status === 'READY' ? 'green' : status === 'FAILED' ? 'red' : 'saffron';
    return <span className={`badge ${cls}`}>{status}</span>;
  };

  const displayPreview = previewUrl || asset?.url;

  return (
    <div style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12, background: '#fff' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
        <div style={{ fontWeight: 600, fontSize: 13 }}>Media Upload</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as 'direct' | 'presigned')}
            disabled={status === 'UPLOADING' || disabled}
            style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '4px 8px', fontSize: 12 }}
          >
            <option value="direct">Direct Upload</option>
            <option value="presigned">Presigned Upload</option>
          </select>
          {statusBadge()}
        </div>
      </div>

      {displayPreview ? (
        <div style={{ marginBottom: 8 }}>
          <img
            src={displayPreview}
            alt="preview"
            style={{ width: '100%', maxHeight: 220, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--line)' }}
          />
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => !disabled && inputRef.current?.click()}
          style={{
            border: `2px dashed ${dragOver ? 'var(--green)' : 'var(--line)'}`,
            borderRadius: 8,
            padding: 24,
            textAlign: 'center',
            cursor: disabled ? 'not-allowed' : 'pointer',
            background: dragOver ? '#eef7f1' : 'var(--cream)',
            marginBottom: 8,
          }}
        >
          <Upload size={24} style={{ color: 'var(--muted)', marginBottom: 8 }} />
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>Drag & drop an image here or click to browse</div>
          <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>Max {maxSizeMB} MB · Images only</div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleInputChange}
        disabled={disabled}
      />

      {file && (
        <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
          {file.name} · {(file.size / 1024).toFixed(1)} KB
        </div>
      )}

      {status === 'UPLOADING' && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ height: 6, background: 'var(--line)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progress}%`, background: 'var(--green)', transition: 'width .2s' }} />
          </div>
        </div>
      )}

      {error && <div className="auth-error" style={{ marginBottom: 8, fontSize: 12 }}>{error}</div>}

      {assetId && status === 'READY' && (
        <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8, wordBreak: 'break-all' }}>
          <div><b>Asset ID:</b> {assetId}</div>
          {asset?.url && <div><b>URL:</b> {asset.url}</div>}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {file && status !== 'READY' && (
          <button type="button" className="btn primary small" onClick={upload} disabled={status === 'UPLOADING' || disabled}>
            {status === 'UPLOADING' ? 'Uploading...' : 'Upload'}
          </button>
        )}
        {status === 'FAILED' && file && (
          <button type="button" className="btn ghost small" onClick={upload}>
            <RefreshCw size={14} /> Retry
          </button>
        )}
        {(file || assetId) && (
          <button type="button" className="btn ghost small" onClick={removeFile} disabled={status === 'UPLOADING'}>
            <X size={14} /> Remove
          </button>
        )}
        {!file && !assetId && (
          <button type="button" className="btn ghost small" onClick={() => inputRef.current?.click()} disabled={disabled}>
            Browse Files
          </button>
        )}
      </div>
    </div>
  );
}

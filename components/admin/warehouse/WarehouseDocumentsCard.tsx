'use client';

import React, { useState } from 'react';
import { Download, ExternalLink, FileText, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { formatDateTime } from '../../../lib/admin-orders';
import {
  documentTypeLabel,
  downloadBlob,
  errorMessage,
  formatFileSize,
  openBlob,
} from '../../../lib/warehouse';
import { warehouseService } from '../../../services/warehouse.service';
import type { OrderDocument } from '../../../types/warehouse.types';

interface WarehouseDocumentsCardProps {
  orderId: string;
  documents: OrderDocument[];
  loading: boolean;
  error: string;
  canCreate: boolean;
  onRefresh: () => void;
  notify: (type: 'success' | 'error', message: string) => void;
}

function safeFilename(document: OrderDocument): string {
  const name = `${document.type}-${document.documentNumber || document.publicId}`;
  return `${name.replace(/[^A-Za-z0-9._-]+/g, '-')}.pdf`;
}

export default function WarehouseDocumentsCard({
  orderId,
  documents,
  loading,
  error,
  canCreate,
  onRefresh,
  notify,
}: WarehouseDocumentsCardProps) {
  const { accessToken } = useAuth();
  const [creating, setCreating] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const createDocuments = async () => {
    if (!canCreate || creating) return;
    setCreating(true);
    try {
      await warehouseService.createDocuments(orderId, accessToken);
      notify('success', 'Shipping documents generated.');
      onRefresh();
    } catch (cause) {
      notify('error', errorMessage(cause, 'Could not create shipping documents.'));
    } finally {
      setCreating(false);
    }
  };

  const download = async (document: OrderDocument) => {
    if (downloading) return;
    setDownloading(document.publicId);
    try {
      const blob = await warehouseService.downloadDocument(document.publicId, accessToken);
      downloadBlob(blob, safeFilename(document));
    } catch (cause) {
      notify('error', errorMessage(cause, 'Could not download the document.'));
    } finally {
      setDownloading(null);
    }
  };

  const open = async (document: OrderDocument) => {
    if (opening) return;
    setOpening(document.publicId);
    try {
      const blob = await warehouseService.downloadDocument(document.publicId, accessToken);
      openBlob(blob, safeFilename(document));
    } catch (cause) {
      notify('error', errorMessage(cause, 'Could not open the document.'));
    } finally {
      setOpening(null);
    }
  };

  return (
    <section className="panel warehouse-card">
      <div className="panel-head">
        <h3><FileText size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Shipping Documents</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" className="icon-btn" onClick={onRefresh} title="Refresh documents" aria-label="Refresh documents" disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : undefined} />
          </button>
          <button type="button" className="btn primary small" onClick={createDocuments} disabled={!canCreate || creating}>
            {creating ? <Loader2 size={14} className="spin" /> : <FileText size={14} />}
            {creating ? 'Creating…' : documents.length ? 'Regenerate' : 'Create Documents'}
          </button>
        </div>
      </div>

      {!canCreate && (
        <p className="warehouse-note">Book the courier first so the commercial invoice and packing list show the air waybill number.</p>
      )}
      {error && <div className="warehouse-callout warning">{error}</div>}

      {loading ? (
        <div className="warehouse-doc-list">
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="warehouse-doc-row" key={index}>
              <span className="skeleton" style={{ width: 160, height: 12 }} />
              <span className="skeleton" style={{ width: 50, height: 12 }} />
            </div>
          ))}
        </div>
      ) : documents.length === 0 ? (
        <p className="warehouse-empty-copy">No shipping documents have been generated for this order yet.</p>
      ) : (
        <div className="warehouse-doc-list">
          {documents.map((document) => (
            <div className="warehouse-doc-row" key={document.publicId}>
              <div>
                <strong>{documentTypeLabel(document.type)}</strong>
                <span>{document.documentNumber || document.publicId}</span>
                <span>
                  {document.shipmentId ? `Shipment ${document.shipmentId}` : 'Order level'}
                  {document.createdAt ? ` · ${formatDateTime(document.createdAt)}` : ''}
                  {` · ${formatFileSize(document.sizeBytes)}`}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={() => open(document)}
                  disabled={opening !== null}
                >
                  {opening === document.publicId ? <Loader2 size={13} className="spin" /> : <ExternalLink size={13} />}
                  Open
                </button>
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={() => download(document)}
                  disabled={downloading !== null}
                >
                  {downloading === document.publicId ? <Loader2 size={13} className="spin" /> : <Download size={13} />}
                  Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

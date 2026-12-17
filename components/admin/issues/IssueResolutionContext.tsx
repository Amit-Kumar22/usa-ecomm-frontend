'use client';

import React from 'react';
import { FileText, ImageIcon, Package, ReceiptText } from 'lucide-react';
import IssuePhotoGallery from './IssuePhotoGallery';
import {
  issueStatusLabel,
  issueStatusTone,
  issueTypeLabel,
  issueTypeTone,
  shortId,
} from '../../../lib/issues';
import type { AdminIssue } from '../../../types/issue.types';

interface IssueResolutionContextProps {
  issue: AdminIssue;
  showPhotos?: boolean;
}

export default function IssueResolutionContext({
  issue,
  showPhotos = false,
}: IssueResolutionContextProps) {
  const report = issue.issue;
  const items = report.items ?? [];

  return (
    <div className="issue-resolution-context">
      <div className="issue-context-head">
        <div className="issue-context-order">
          <span className="issue-context-icon"><ReceiptText size={16} /></span>
          <div>
            <span>Order</span>
            <b>{issue.orderNumber || '—'}</b>
          </div>
        </div>
        <div className="issue-context-badges">
          <span className={`badge ${issueTypeTone(report.type)}`}>{issueTypeLabel(report.type)}</span>
          <span className={`badge ${issueStatusTone(report.status)}`}>{issueStatusLabel(report.status)}</span>
        </div>
      </div>

      <div className="issue-context-meta">
        <span>Issue ID <b className="mono" title={report.publicId}>{shortId(report.publicId, 16)}</b></span>
        <span>Order ID <b className="mono" title={issue.orderId}>{shortId(issue.orderId, 16)}</b></span>
        <span><ImageIcon size={12} /> {report.photoIds?.length ?? 0} photo{(report.photoIds?.length ?? 0) === 1 ? '' : 's'}</span>
      </div>

      <div className="issue-context-description">
        <span><FileText size={12} /> Customer Description</span>
        <p>{report.description || 'No description provided.'}</p>
      </div>

      <div className="issue-context-products">
        <div className="issue-context-section-head">
          <span><Package size={13} /> Reported Products</span>
          <small>{items.length} line item{items.length === 1 ? '' : 's'}</small>
        </div>
        {items.length === 0 ? (
          <p className="muted">No product lines were attached to this report.</p>
        ) : (
          <ul>
            {items.map((item, index) => (
              <li key={`${item.variantId || item.sku || item.productName}-${index}`}>
                <span className="issue-context-qty">{item.quantity}×</span>
                <div>
                  <b>{item.productName || 'Unknown product'}</b>
                  <small>
                    {[item.variantName, item.sku ? `SKU ${item.sku}` : ''].filter(Boolean).join(' · ') || 'No variant details'}
                  </small>
                  {item.exchange && (
                    <small className="issue-context-exchange">
                      Exchange for {[item.exchange.variantName, item.exchange.sku ? `SKU ${item.exchange.sku}` : ''].filter(Boolean).join(' · ') || item.exchange.variantId}
                    </small>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showPhotos && (
        <div className="issue-context-photos">
          <div className="issue-context-section-head">
            <span><ImageIcon size={13} /> Reported Photos</span>
            <small>{report.photoIds?.length ?? 0} attached</small>
          </div>
          <IssuePhotoGallery
            issueId={report.publicId}
            photoIds={report.photoIds ?? []}
            compact
          />
        </div>
      )}
    </div>
  );
}

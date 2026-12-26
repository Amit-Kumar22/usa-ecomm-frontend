'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, ImageOff, Loader2, X } from 'lucide-react';
import { adminComboService } from '../../../services/admin/admin-combo.service';
import { comboDiscountLabel, comboErrorMessage, formatComboDate, money } from '../../../lib/admin-combos';
import type { Combo } from '../../../types/combo.types';
import ComboStatusBadges from './ComboStatusBadges';
import { useBodyScrollLock } from '../../../hooks/use-body-scroll-lock';

interface ComboDetailsProps {
  open: boolean;
  comboId: string | null;
  token: string | null;
  onClose: () => void;
  onEdit: (combo: Combo) => void;
}

export default function ComboDetails({ open, comboId, token, onClose, onEdit }: ComboDetailsProps) {
  const [combo, setCombo] = useState<Combo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useBodyScrollLock(open);

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setError('');
    setCombo(null);
    try {
      setCombo(await adminComboService.getComboById(id, token));
    } catch (err) {
      setError(comboErrorMessage(err, 'Failed to load combo.'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (open && comboId) void load(comboId);
  }, [open, comboId, load]);

  if (!open) return null;

  const units = combo ? combo.items.reduce((sum, item) => sum + (item.quantity || 0), 0) : 0;

  return (
    <div className="modal-backdrop combo-modal-backdrop" onClick={onClose}>
      <div className="modal combo-form-modal combo-details-modal" role="dialog" aria-modal="true" aria-labelledby="combo-details-title" onClick={(e) => e.stopPropagation()}>
        <div className="combo-modal-head">
          <h3 id="combo-details-title">{combo ? combo.name : 'Buy-Together Deal'}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="combo-modal-body">
          {loading ? (
            <div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading combo…</div>
          ) : error ? (
            <div className="combo-modal-state">
              <div className="auth-error">{error}</div>
              {comboId && <button type="button" className="btn ghost small" onClick={() => void load(comboId)}>Retry</button>}
            </div>
          ) : combo ? (
            <>
              <div className="combo-details-top">
                {combo.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={combo.imageUrl} alt={combo.name} className="combo-details-image" />
                ) : (
                  <div className="combo-details-image combo-thumb-empty"><ImageOff size={22} /></div>
                )}
                <div className="combo-details-summary">
                  <div className="combo-details-badges"><ComboStatusBadges combo={combo} /></div>
                  <div className="muted combo-details-slug">/{combo.slug || '—'}</div>
                  {combo.description && <p className="combo-details-desc">{combo.description}</p>}
                </div>
              </div>

              <dl className="combo-details-grid">
                <div><dt>Discount</dt><dd>{comboDiscountLabel(combo)}</dd></div>
                <div><dt>Regular price</dt><dd>{money(combo.regularPrice)}</dd></div>
                <div><dt>Set price</dt><dd>{money(combo.setPrice)}</dd></div>
                <div><dt>Combo price</dt><dd className="combo-strong">{money(combo.comboPrice)}</dd></div>
                <div><dt>Customer saves</dt><dd className="combo-saving">{money(combo.saving)}</dd></div>
                <div><dt>Sort order</dt><dd>{combo.sortOrder ?? 0}</dd></div>
                <div><dt>Valid from</dt><dd>{formatComboDate(combo.validFrom)}</dd></div>
                <div><dt>Valid to</dt><dd>{formatComboDate(combo.validTo)}</dd></div>
              </dl>

              <h4 className="combo-details-subhead">Products ({combo.items.length} variants, {units} units per set)</h4>
              <div className="table-wrap">
                <table className="data-table combo-items-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Variant</th>
                      <th>Qty</th>
                      <th>Unit price</th>
                      <th>Regular unit</th>
                      <th>Availability</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combo.items.map((item) => (
                      <tr key={item.variantId}>
                        <td>
                          <div className="combo-item-cell">
                            {item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.imageUrl} alt="" className="combo-thumb" />
                            ) : (
                              <span className="combo-thumb combo-thumb-empty"><ImageOff size={14} /></span>
                            )}
                            <span>{item.productName || item.productSlug || '—'}</span>
                          </div>
                        </td>
                        <td>{item.variantName || '—'}</td>
                        <td>{item.quantity}</td>
                        <td>{money(item.unitPrice)}</td>
                        <td>{money(item.regularUnitPrice)}</td>
                        <td>
                          {item.available === undefined ? '—' : (
                            <span className={`badge ${item.available ? 'blue' : 'red'}`}>{item.available ? 'Available' : 'Unavailable'}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </div>

        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
          {combo && (
            <button type="button" className="btn primary" onClick={() => onEdit(combo)}>
              <Edit3 size={14} /> Edit
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

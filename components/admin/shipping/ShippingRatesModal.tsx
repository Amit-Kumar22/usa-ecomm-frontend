'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { adminShippingService } from '../../../services/admin/admin-shipping.service';
import {
  errorMessage,
  formatMoney,
  MAX_RATE_SLABS,
  ratesForService,
  rateDraftFromRate,
  SERVICE_LEVEL_LABELS,
  SERVICE_LEVEL_SHORT_LABELS,
  toShippingSlabs,
  validateSlabPrice,
  validateSlabWeight,
  weightToKg,
} from '../../../lib/shipping';
import type {
  RateSlabDraft,
  RateSlabDraftErrors,
  ShippingServiceLevel,
  ShippingZone,
} from '../../../types/shipping.types';

interface ShippingRatesModalProps {
  open: boolean;
  zone: ShippingZone | null;
  initialServiceLevel?: ShippingServiceLevel;
  token: string | null;
  onClose: () => void;
  onSaved: (message: string, zone: ShippingZone) => void;
}

const LEVELS: ShippingServiceLevel[] = ['STANDARD', 'EXPRESS'];

export default function ShippingRatesModal({
  open,
  zone,
  initialServiceLevel = 'STANDARD',
  token,
  onClose,
  onSaved,
}: ShippingRatesModalProps) {
  const idRef = useRef(0);
  const savingRef = useRef(false);

  const [currentZone, setCurrentZone] = useState<ShippingZone | null>(zone);
  const [activeLevel, setActiveLevel] = useState<ShippingServiceLevel>(initialServiceLevel);
  const [drafts, setDrafts] = useState<Record<ShippingServiceLevel, RateSlabDraft[]>>({
    STANDARD: [],
    EXPRESS: [],
  });
  const [errors, setErrors] = useState<Record<string, RateSlabDraftErrors>>({});
  const [formError, setFormError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingLatest, setLoadingLatest] = useState(false);
  const [latestError, setLatestError] = useState('');

  const nextId = () => {
    idRef.current += 1;
    return `slab-${Date.now()}-${idRef.current}`;
  };

  const buildLevelDrafts = (source: ShippingZone, level: ShippingServiceLevel): RateSlabDraft[] =>
    ratesForService(source, level).map((rate) => rateDraftFromRate(rate, nextId()));

  const buildDrafts = (source: ShippingZone): Record<ShippingServiceLevel, RateSlabDraft[]> => ({
    STANDARD: buildLevelDrafts(source, 'STANDARD'),
    EXPRESS: buildLevelDrafts(source, 'EXPRESS'),
  });

  useEffect(() => {
    if (!open || !zone) return;

    setActiveLevel(initialServiceLevel);
    setCurrentZone(zone);
    setDrafts(buildDrafts(zone));
    setErrors({});
    setFormError('');
    setSavedNotice('');
    setSaving(false);
    savingRef.current = false;
    setLatestError('');
    setLoadingLatest(Boolean(token));

    if (!token) {
      setLoadingLatest(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    adminShippingService
      .getShippingZoneById(zone.publicId, token, controller.signal)
      .then((latest) => {
        if (!active) return;
        setCurrentZone(latest);
        setDrafts(buildDrafts(latest));
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setLatestError(errorMessage(
          cause,
          'Could not refresh the latest rates. You are viewing the last loaded zone data.',
        ));
      })
      .finally(() => {
        if (active) setLoadingLatest(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, zone?.publicId, token, initialServiceLevel]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activeDrafts = drafts[activeLevel] ?? [];
  const standardCount = drafts.STANDARD.length;
  const expressCount = drafts.EXPRESS.length;
  const rateCounts = useMemo(() => ({ STANDARD: standardCount, EXPRESS: expressCount }), [standardCount, expressCount]);

  if (!open || !zone) return null;

  const handleClose = () => {
    if (savingRef.current) return;
    onClose();
  };

  const updateActiveDrafts = (updater: (current: RateSlabDraft[]) => RateSlabDraft[]) => {
    setDrafts((current) => ({
      ...current,
      [activeLevel]: updater(current[activeLevel]),
    }));
    setSavedNotice('');
  };

  const updateDraft = (id: string, field: 'price' | 'weight', value: string) => {
    updateActiveDrafts((current) => current.map((draft) => (
      draft.id === id ? { ...draft, [field]: value } : draft
    )));
    setErrors((current) => {
      if (!current[id]?.[field]) return current;
      const next = { ...current, [id]: { ...current[id] } };
      delete next[id][field];
      if (!next[id].price && !next[id].weight) delete next[id];
      return next;
    });
    setFormError('');
  };

  const addSlab = () => {
    if (activeDrafts.length >= MAX_RATE_SLABS) {
      setFormError(`A service level cannot contain more than ${MAX_RATE_SLABS} slabs.`);
      return;
    }
    const previous = activeDrafts[activeDrafts.length - 1];
    const suggestedWeight = previous && /^\d+$/.test(previous.weight.trim())
      ? String(Number(previous.weight) + 500)
      : '';
    updateActiveDrafts((current) => [
      ...current,
      { id: nextId(), price: '', weight: suggestedWeight },
    ]);
    setFormError('');
  };

  const removeSlab = (id: string) => {
    updateActiveDrafts((current) => current.filter((draft) => draft.id !== id));
    setErrors((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const switchLevel = (level: ShippingServiceLevel) => {
    if (saving) return;
    setActiveLevel(level);
    setErrors({});
    setFormError('');
    setSavedNotice('');
  };

  const validateActiveDrafts = (): boolean => {
    const nextErrors: Record<string, RateSlabDraftErrors> = {};
    const weights = new Map<number, string[]>();

    activeDrafts.forEach((draft) => {
      const weightError = validateSlabWeight(draft.weight);
      const priceError = validateSlabPrice(draft.price);
      if (weightError || priceError) {
        nextErrors[draft.id] = {
          ...(weightError ? { weight: weightError } : {}),
          ...(priceError ? { price: priceError } : {}),
        };
      }
      if (!weightError) {
        const weight = Number(draft.weight);
        const owners = weights.get(weight) ?? [];
        owners.push(draft.id);
        weights.set(weight, owners);
      }
    });

    weights.forEach((ids) => {
      if (ids.length <= 1) return;
      ids.forEach((id) => {
        nextErrors[id] = { ...nextErrors[id], weight: 'Duplicate weight limit.' };
      });
    });

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError('Fix the highlighted slab fields before saving.');
      return false;
    }
    if (activeDrafts.length > MAX_RATE_SLABS) {
      setFormError(`A service level cannot contain more than ${MAX_RATE_SLABS} slabs.`);
      return false;
    }
    setFormError('');
    return true;
  };

  const save = async () => {
    if (savingRef.current) return;
    if (!validateActiveDrafts()) return;
    if (!token) {
      setFormError('Please sign in again to save shipping rates.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSavedNotice('');
    try {
      const slabs = toShippingSlabs(activeDrafts);
      const updated = await adminShippingService.updateShippingZoneRates(
        currentZone?.publicId || zone.publicId,
        activeLevel,
        { slabs },
        token,
      );
      setCurrentZone(updated);
      setDrafts((current) => ({
        ...current,
        [activeLevel]: buildLevelDrafts(updated, activeLevel),
      }));
      const label = SERVICE_LEVEL_SHORT_LABELS[activeLevel];
      const message = slabs.length === 0
        ? `${label} rates disabled for ${updated.name || zone.name}.`
        : `${label} rates saved for ${updated.name || zone.name}.`;
      setSavedNotice(message);
      onSaved(message, updated);
    } catch (cause: unknown) {
      setFormError(errorMessage(cause, 'Failed to save shipping rates.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const reloadLatest = () => {
    if (!zone || !token || loadingLatest) return;
    setLoadingLatest(true);
    setLatestError('');
    adminShippingService
      .getShippingZoneById(zone.publicId, token)
      .then((latest) => {
        setCurrentZone(latest);
        setDrafts(buildDrafts(latest));
        setErrors({});
        setFormError('');
        setSavedNotice('');
      })
      .catch((cause: unknown) => {
        setLatestError(errorMessage(cause, 'Could not refresh the latest shipping rates.'));
      })
      .finally(() => setLoadingLatest(false));
  };

  const zoneLabel = currentZone?.name || zone.name;
  const zoneCode = currentZone?.code || zone.code;

  return (
    <div className="modal-backdrop shipping-modal-backdrop" onClick={handleClose}>
      <div
        className="modal shipping-modal rates-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shipping-rates-title"
      >
        <div className="shipping-modal-head">
          <div>
            <span className="shipping-modal-eyebrow">Weight-based pricing</span>
            <h3 id="shipping-rates-title">Manage Shipping Rates</h3>
            <p className="muted">
              {zoneLabel} <span className="mono">{zoneCode}</span>
              <span className={`badge ${zone.active ? 'green' : 'gray'}`} style={{ marginLeft: 8 }}>
                {zone.active ? 'Active' : 'Inactive'}
              </span>
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            disabled={saving}
            aria-label="Close shipping rates"
          >
            <X size={16} />
          </button>
        </div>

        <div className="shipping-rate-tabs" role="tablist" aria-label="Shipping service level">
          {LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              role="tab"
              aria-selected={activeLevel === level}
              className={`shipping-rate-tab ${activeLevel === level ? 'is-active' : ''}`}
              onClick={() => switchLevel(level)}
              disabled={saving}
            >
              <span className="shipping-rate-tab-icon">
                {level === 'STANDARD' ? <Truck size={16} /> : <Scale size={16} />}
              </span>
              <span>
                <b>{SERVICE_LEVEL_SHORT_LABELS[level]}</b>
                <small>{rateCounts[level]} slab{rateCounts[level] === 1 ? '' : 's'}</small>
              </span>
              <span className={`shipping-rate-tab-dot ${rateCounts[level] > 0 ? 'is-configured' : ''}`} />
            </button>
          ))}
        </div>

        {loadingLatest ? (
          <div className="shipping-rates-loading">
            <span className="skeleton" style={{ width: 180, height: 16 }} />
            <span className="skeleton" style={{ width: '100%', height: 150 }} />
          </div>
        ) : (
          <>
            {latestError && (
              <div className="shipping-inline-warning">
                <AlertCircle size={15} />
                <span>{latestError}</span>
                <button type="button" className="btn ghost small" onClick={reloadLatest}>
                  <RefreshCw size={13} /> Retry
                </button>
              </div>
            )}

            <div className="shipping-rate-panel" role="tabpanel">
              <div className="shipping-rate-toolbar">
                <div>
                  <h4>{SERVICE_LEVEL_LABELS[activeLevel]}</h4>
                  <p>
                    Each slab applies up to and including its maximum weight. Orders heavier than the
                    largest slab cannot use this service level.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={addSlab}
                  disabled={saving || activeDrafts.length >= MAX_RATE_SLABS}
                >
                  <Plus size={14} /> Add Slab
                </button>
              </div>

              {activeDrafts.length === 0 ? (
                <div className="shipping-rate-empty">
                  <span className="shipping-rate-empty-icon"><Truck size={21} /></span>
                  <b>No {SERVICE_LEVEL_SHORT_LABELS[activeLevel].toLowerCase()} slabs configured</b>
                  <span>
                    Add your first weight slab, or save the empty list to disable this service level
                    for the zone.
                  </span>
                  <button type="button" className="btn primary small" onClick={addSlab} disabled={saving}>
                    <Plus size={14} /> Add First Slab
                  </button>
                </div>
              ) : (
                <div className="table-wrap shipping-slab-wrap">
                  <table className="data-table shipping-slab-table">
                    <thead>
                      <tr>
                        <th className="shipping-slab-index">#</th>
                        <th>Maximum Weight (g)</th>
                        <th>Shipping Price (USD)</th>
                        <th className="text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeDrafts.map((draft, index) => {
                        const rowErrors = errors[draft.id] ?? {};
                        return (
                          <tr key={draft.id}>
                            <td className="shipping-slab-index">{index + 1}</td>
                            <td>
                              <div className={`shipping-slab-field ${rowErrors.weight ? 'has-error' : ''}`}>
                                <div className="shipping-slab-input-wrap">
                                  <input
                                    type="number"
                                    min="1"
                                    max="1000000"
                                    step="1"
                                    value={draft.weight}
                                    onChange={(event) => updateDraft(draft.id, 'weight', event.target.value)}
                                    placeholder="1000"
                                    disabled={saving}
                                    aria-label={`Maximum weight for slab ${index + 1}`}
                                  />
                                  <span>g</span>
                                </div>
                                {rowErrors.weight ? (
                                  <small className="shipping-field-error">{rowErrors.weight}</small>
                                ) : (
                                  <small className="field-hint">
                                    {draft.weight && /^\d+$/.test(draft.weight.trim()) && Number(draft.weight) >= 1 && Number(draft.weight) <= 1000000
                                      ? `≈ ${weightToKg(Number(draft.weight))} kg`
                                      : 'Inclusive upper limit'}
                                  </small>
                                )}
                              </div>
                            </td>
                            <td>
                              <div className={`shipping-slab-field ${rowErrors.price ? 'has-error' : ''}`}>
                                <div className="shipping-slab-input-wrap">
                                  <span>$</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={draft.price}
                                    onChange={(event) => updateDraft(draft.id, 'price', event.target.value)}
                                    placeholder="12.99"
                                    disabled={saving}
                                    aria-label={`Shipping price for slab ${index + 1}`}
                                  />
                                </div>
                                {rowErrors.price ? (
                                  <small className="shipping-field-error">{rowErrors.price}</small>
                                ) : (
                                  <small className="field-hint">
                                    {draft.price && !validateSlabPrice(draft.price)
                                      ? formatMoney({
                                        amount: draft.price,
                                        amountMinor: Math.round(Number(draft.price) * 100),
                                        currency: 'USD',
                                      })
                                      : 'USD, up to 2 decimals'}
                                  </small>
                                )}
                              </div>
                            </td>
                            <td>
                              <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  className="icon-btn danger"
                                  onClick={() => removeSlab(draft.id)}
                                  disabled={saving}
                                  title="Remove slab"
                                  aria-label={`Remove slab ${index + 1}`}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {formError && (
                <div className="auth-error" style={{ marginTop: 14 }}>{formError}</div>
              )}
              {savedNotice && (
                <div className="shipping-save-notice">{savedNotice}</div>
              )}
            </div>
          </>
        )}

        <div className="shipping-rates-foot">
          <p>
            Saving replaces every {SERVICE_LEVEL_SHORT_LABELS[activeLevel].toUpperCase()} slab for this
            zone. The other service level is not changed.
          </p>
          <div className="shipping-rates-foot-actions">
            <button type="button" className="btn ghost" onClick={handleClose} disabled={saving}>
              Close
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={save}
              disabled={saving || loadingLatest}
            >
              {saving
                ? <><Loader2 size={15} className="spin" /> Saving…</>
                : activeDrafts.length === 0
                  ? `Save & Disable ${SERVICE_LEVEL_SHORT_LABELS[activeLevel]}`
                  : `Save ${SERVICE_LEVEL_SHORT_LABELS[activeLevel]} Rates`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

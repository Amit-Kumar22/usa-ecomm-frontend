'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { adminProductService } from '../../../services/admin/admin-product.service';
import { adminPurchaseOrderService } from '../../../services/admin/admin-purchase-order.service';
import { apiErrorMessage } from '../../../lib/procurement';
import type { AdminProduct, AdminProductSummary } from '../../../types/product.types';
import type { PurchaseOrderItemRequest } from '../../../types/procurement.types';

interface SupplierOption {
  value: string;
  label: string;
}

interface PurchaseOrderFormProps {
  open: boolean;
  token: string | null;
  suppliers: SupplierOption[];
  suppliersLoading?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

interface LineItem {
  productId: string;
  variantId: string;
  quantity: string;
  unitCost: string;
}

const emptyLine = (): LineItem => ({ productId: '', variantId: '', quantity: '1', unitCost: '' });

export default function PurchaseOrderForm({
  open,
  token,
  suppliers,
  suppliersLoading = false,
  onClose,
  onSaved,
}: PurchaseOrderFormProps) {
  const [supplierId, setSupplierId] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([emptyLine()]);
  const [products, setProducts] = useState<AdminProductSummary[]>([]);
  const [details, setDetails] = useState<Record<string, AdminProduct>>({});
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingProductId, setLoadingProductId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSupplierId('');
    setExpectedDate('');
    setWarehouse('');
    setNotes('');
    setItems([emptyLine()]);
    setError('');
    setDetails({});

    let active = true;
    setLoadingProducts(true);
    adminProductService.list({ page: 0, size: 200, sort: 'name,ASC' }, token)
      .then((page) => {
        if (active) setProducts(page.content ?? []);
      })
      .catch((cause: unknown) => {
        if (active) setError(apiErrorMessage(cause, 'Failed to load products.'));
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });

    return () => { active = false; };
  }, [open, token]);

  const productMap = useMemo(() => new Map(products.map((product) => [product.publicId, product])), [products]);

  const updateLine = (index: number, patch: Partial<LineItem>) => {
    setItems((previous) => previous.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line));
  };

  const selectProduct = async (index: number, productId: string) => {
    updateLine(index, { productId, variantId: '' });
    if (!productId || details[productId]) return;
    setLoadingProductId(productId);
    try {
      const product = await adminProductService.get(productId, token);
      setDetails((previous) => ({ ...previous, [productId]: product }));
    } catch (cause: unknown) {
      setError(apiErrorMessage(cause, 'Failed to load product variants.'));
    } finally {
      setLoadingProductId(null);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const validLines: PurchaseOrderItemRequest[] = items.map((line) => ({
      variantId: line.variantId,
      quantity: Number(line.quantity),
      unitCost: Number(line.unitCost),
    }));

    if (!supplierId) return setError('Please select a supplier.');
    if (!validLines.length || validLines.some((line) => !line.variantId || line.quantity <= 0 || line.unitCost < 0 || !Number.isFinite(line.unitCost))) {
      return setError('Select a product variant and enter a valid quantity and unit cost for every line.');
    }

    setSubmitting(true);
    setError('');
    try {
      await adminPurchaseOrderService.create({
        supplierId,
        items: validLines,
        expectedDate: expectedDate || undefined,
        warehouse: warehouse.trim() || undefined,
        notes: notes.trim() || undefined,
      }, token);
      onSaved('Purchase order created successfully.');
    } catch (cause: unknown) {
      setError(apiErrorMessage(cause, 'Failed to create purchase order.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={() => !submitting && onClose()}>
      <form className="modal" style={{ maxWidth: 900 }} onClick={(event) => event.stopPropagation()} onSubmit={submit}>
        <div className="refund-modal-head">
          <div>
            <h3>Create purchase order</h3>
            <p className="muted">Create a draft purchase order for a supplier.</p>
          </div>
          <button data-modal-close type="button" className="icon-btn" onClick={onClose} disabled={submitting} aria-label="Close" style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}>
            <X size={16} />
          </button>
        </div>

        {error && <div className="auth-error" style={{ marginBottom: 14 }} role="alert">{error}</div>}

        <div className="modal-grid">
          <label className="field">
            <span>Supplier *</span>
            <select value={supplierId} onChange={(event) => setSupplierId(event.target.value)} disabled={suppliersLoading} required>
              <option value="">{suppliersLoading ? 'Loading suppliers...' : 'Select supplier'}</option>
              {suppliers.map((supplier) => <option key={supplier.value} value={supplier.value}>{supplier.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Expected date</span>
            <input type="date" value={expectedDate} onChange={(event) => setExpectedDate(event.target.value)} />
          </label>
          <label className="field">
            <span>Warehouse</span>
            <input value={warehouse} onChange={(event) => setWarehouse(event.target.value)} placeholder="e.g. GAYA-01" />
          </label>
          <label className="field">
            <span>Notes</span>
            <input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional notes" />
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, margin: '22px 0 10px' }}>
          <h4 style={{ margin: 0 }}>Line items</h4>
          <button type="button" className="btn ghost small" onClick={() => setItems((previous) => [...previous, emptyLine()])}>
            <Plus size={14} /> Add item
          </button>
        </div>

        <div className="po-line-items">
          {items.map((line, index) => {
            const variants = line.productId ? details[line.productId]?.variants ?? [] : [];
            return (
              <div className="po-line-item" key={index}>
                <label className="field"><span>Product</span><select value={line.productId} onChange={(event) => selectProduct(index, event.target.value)} disabled={loadingProducts}>
                  <option value="">{loadingProducts ? 'Loading products...' : 'Select product'}</option>
                  {products.map((product) => <option key={product.publicId} value={product.publicId}>{product.name}{product.sku ? ` (${product.sku})` : ''}</option>)}
                </select></label>
                <label className="field"><span>Variant</span><select value={line.variantId} onChange={(event) => updateLine(index, { variantId: event.target.value })} disabled={!line.productId || loadingProductId === line.productId}>
                  <option value="">{loadingProductId === line.productId ? 'Loading variants...' : variants.length ? 'Select variant' : 'No variants'}</option>
                  {variants.map((variant) => <option key={variant.publicId} value={variant.publicId}>{variant.name} · {variant.sku}</option>)}
                </select></label>
                <label className="field"><span>Qty</span><input type="number" min="1" step="1" value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })} /></label>
                <label className="field"><span>Unit cost</span><input type="number" min="0" step="0.01" value={line.unitCost} onChange={(event) => updateLine(index, { unitCost: event.target.value })} /></label>
                <button type="button" className="icon-btn danger" onClick={() => setItems((previous) => previous.filter((_, lineIndex) => lineIndex !== index))} disabled={items.length === 1} aria-label="Remove line item"><Trash2 size={15} /></button>
              </div>
            );
          })}
        </div>

        <div className="modal-actions">
          <button data-modal-close type="button" className="btn ghost" onClick={onClose} disabled={submitting}>Cancel</button>
          <button type="submit" className="btn primary" disabled={submitting || loadingProducts}>{submitting ? 'Creating...' : 'Create Purchase Order'}</button>
        </div>
      </form>
    </div>
  );
}

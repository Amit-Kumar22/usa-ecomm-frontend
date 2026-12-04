'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminDutiesService } from '../../../services/admin/admin-duties.service';
import {
  averageTaxRate,
  formatTaxRate,
} from '../../../lib/duties';
import type {
  CustomsFeeConfig,
  SalesTaxRule,
  SalesTaxRuleStatusFilter,
} from '../../../types/duties.types';
import CustomsFeeSection from '../../../components/admin/duties/CustomsFeeSection';
import CustomsFeeForm from '../../../components/admin/duties/CustomsFeeForm';
import SalesTaxRuleFilters from '../../../components/admin/duties/SalesTaxRuleFilters';
import SalesTaxRulesTable from '../../../components/admin/duties/SalesTaxRulesTable';
import SalesTaxRuleForm from '../../../components/admin/duties/SalesTaxRuleForm';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function DutiesInner() {
  const { accessToken } = useAuth();

  const [customs, setCustoms] = useState<CustomsFeeConfig | null>(null);
  const [customsLoading, setCustomsLoading] = useState(true);
  const [customsError, setCustomsError] = useState('');

  const [rules, setRules] = useState<SalesTaxRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [rulesError, setRulesError] = useState('');

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SalesTaxRuleStatusFilter>('all');
  const [sort, setSort] = useState('stateCode,ASC');

  const [customsModalOpen, setCustomsModalOpen] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [ruleModalMode, setRuleModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selectedRule, setSelectedRule] = useState<SalesTaxRule | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const loadCustoms = useCallback(async () => {
    if (!accessToken) return;
    setCustomsLoading(true);
    setCustomsError('');
    try {
      const config = await adminDutiesService.getCustomsFee(accessToken);
      setCustoms(config);
    } catch (err: unknown) {
      setCustomsError(err instanceof Error ? err.message : 'Failed to load customs fee configuration.');
    } finally {
      setCustomsLoading(false);
    }
  }, [accessToken]);

  const loadRules = useCallback(async () => {
    if (!accessToken) return;
    setRulesLoading(true);
    setRulesError('');
    try {
      const list = await adminDutiesService.getSalesTaxRules(accessToken);
      setRules(list);
    } catch (err: unknown) {
      setRulesError(err instanceof Error ? err.message : 'Failed to load sales tax rules.');
      setRules([]);
    } finally {
      setRulesLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadCustoms();
  }, [loadCustoms]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const refreshAll = () => {
    loadCustoms();
    loadRules();
  };

  const openRuleModal = (mode: 'create' | 'edit' | 'view', rule: SalesTaxRule | null) => {
    setRuleModalMode(mode);
    setSelectedRule(rule);
    setRuleModalOpen(true);
  };

  const activeCount = rules.filter((rule) => rule.enabled).length;
  const disabledCount = rules.length - activeCount;
  const avgRate = averageTaxRate(rules.filter((rule) => rule.enabled));

  const filteredRules = useMemo(() => {
    const search = debouncedQuery.trim().toUpperCase();
    let list = rules;

    if (search) {
      list = list.filter((rule) => rule.stateCode.includes(search));
    }
    if (statusFilter === 'enabled') {
      list = list.filter((rule) => rule.enabled);
    } else if (statusFilter === 'disabled') {
      list = list.filter((rule) => !rule.enabled);
    }

    const [field, direction] = sort.split(',');
    const factor = direction === 'ASC' ? 1 : -1;

    return [...list].sort((a, b) => {
      let comparison = 0;
      if (field === 'ratePercent') {
        comparison = a.ratePercent - b.ratePercent;
      } else if (field === 'updatedAt') {
        const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        comparison = (Number.isFinite(aTime) ? aTime : 0) - (Number.isFinite(bTime) ? bTime : 0);
      } else {
        comparison = a.stateCode.localeCompare(b.stateCode);
      }
      return comparison * factor;
    });
  }, [rules, debouncedQuery, statusFilter, sort]);

  const refreshing = customsLoading || rulesLoading;

  return (
    <>
      <div className="duties-page-head">
        <div>
          <h1 className="page-title">Duties &amp; Sales Tax</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Configure customs fees and state-wise sales tax collection rules.
          </p>
        </div>
        <div className="panel-actions duties-page-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={refreshAll}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => openRuleModal('create', null)}
          >
            <Plus size={16} /> Add New Tax Rule
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Configured States</div>
          <div className="kpi-value">{rulesLoading ? '—' : rules.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Tax Rules</div>
          <div className="kpi-value green">{rulesLoading ? '—' : activeCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Disabled Tax Rules</div>
          <div className="kpi-value" style={{ color: 'var(--muted)' }}>
            {rulesLoading ? '—' : disabledCount}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Average Tax Rate</div>
          <div className="kpi-value saffron">
            {rulesLoading ? '—' : avgRate === null ? '—' : `${formatTaxRate(avgRate)}%`}
          </div>
        </div>
      </div>

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.message}
        </div>
      )}

      <CustomsFeeSection
        config={customs}
        loading={customsLoading}
        error={customsError}
        onEdit={() => setCustomsModalOpen(true)}
        onRetry={loadCustoms}
      />

      <div className="panel">
        <div className="duties-section-head">
          <div>
            <h3>State Sales Tax Rules ({rules.length})</h3>
            <p className="page-sub duties-panel-sub">
              States without an enabled rule are not taxed. Editing a state replaces its existing
              rule.
            </p>
          </div>
          <SalesTaxRuleFilters
            query={query}
            onQueryChange={setQuery}
            status={statusFilter}
            onStatusChange={setStatusFilter}
            sort={sort}
            onSortChange={setSort}
            onReset={() => {
              setQuery('');
              setDebouncedQuery('');
              setStatusFilter('all');
              setSort('stateCode,ASC');
            }}
          />
        </div>

        {rulesError && (
          <div className="duties-error-row" style={{ marginBottom: 14 }}>
            <div className="auth-error" style={{ flex: 1 }}>
              {rulesError}
            </div>
            <button type="button" className="btn ghost small" onClick={loadRules}>
              Retry
            </button>
          </div>
        )}

        <SalesTaxRulesTable
          rules={filteredRules}
          total={rules.length}
          loading={rulesLoading}
          onView={(rule) => openRuleModal('view', rule)}
          onEdit={(rule) => openRuleModal('edit', rule)}
          onAdd={() => openRuleModal('create', null)}
        />
      </div>

      <CustomsFeeForm
        open={customsModalOpen}
        config={customs}
        token={accessToken}
        onClose={() => setCustomsModalOpen(false)}
        onSaved={(message) => {
          showToast('success', message);
          loadCustoms();
        }}
      />

      <SalesTaxRuleForm
        open={ruleModalOpen}
        mode={ruleModalMode}
        rule={selectedRule}
        token={accessToken}
        onClose={() => setRuleModalOpen(false)}
        onSaved={(saved, message) => {
          showToast('success', message);
          setSelectedRule(saved);
          loadRules();
        }}
      />
    </>
  );
}

export default function AdminDutiesPage() {
  return (
    <AdminLayout>
      <DutiesInner />
    </AdminLayout>
  );
}

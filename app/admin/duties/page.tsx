'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Landmark, Percent, Plus, Receipt, RefreshCw, Search } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminDutiesService } from '../../../services/admin/admin-duties.service';
import {
  averageTaxRate,
  buildSalesTaxRuleRequest,
  dutyRateErrorMessage,
  formatHsCode,
  formatTaxRate,
  hsCodeDigits,
  stateName,
} from '../../../lib/duties';
import type {
  CustomsFeeConfig,
  DutyRate,
  SalesTaxRule,
  SalesTaxRuleStatusFilter,
} from '../../../types/duties.types';
import CustomsFeeSection from '../../../components/admin/duties/CustomsFeeSection';
import CustomsFeeForm from '../../../components/admin/duties/CustomsFeeForm';
import SalesTaxRuleFilters from '../../../components/admin/duties/SalesTaxRuleFilters';
import SalesTaxRulesTable from '../../../components/admin/duties/SalesTaxRulesTable';
import SalesTaxRuleForm from '../../../components/admin/duties/SalesTaxRuleForm';
import DutyRatesTable from '../../../components/admin/duties/DutyRatesTable';
import DutyRateForm from '../../../components/admin/duties/DutyRateForm';
import DeleteDutyRateDialog from '../../../components/admin/duties/DeleteDutyRateDialog';
import HsClassificationsPanel from '../../../components/admin/duties/HsClassificationsPanel';
import HsClassificationForm from '../../../components/admin/duties/HsClassificationForm';
import { resolveClassifications, type ResolvedClassification } from '../../../lib/hs-classifications';

type DutiesTab = 'customs' | 'rates' | 'sales-tax';

const DUTIES_TABS: { value: DutiesTab; label: string; icon: React.ElementType }[] = [
  { value: 'customs', label: 'Customs Fee', icon: Receipt },
  { value: 'rates', label: 'Customs Duty Rates', icon: Percent },
  { value: 'sales-tax', label: 'Sales Tax', icon: Landmark },
];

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

  const [tab, setTab] = useState<DutiesTab>('customs');

  const [rates, setRates] = useState<DutyRate[]>([]);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [ratesError, setRatesError] = useState('');
  const [rateQuery, setRateQuery] = useState('');
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [selectedRate, setSelectedRate] = useState<DutyRate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DutyRate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [togglingState, setTogglingState] = useState<string | null>(null);
  const [classTarget, setClassTarget] = useState<ResolvedClassification | null>(null);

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

  const loadRates = useCallback(async () => {
    if (!accessToken) return;
    setRatesLoading(true);
    setRatesError('');
    try {
      const list = await adminDutiesService.getDutyRates(accessToken);
      setRates(list);
    } catch (err: unknown) {
      setRatesError(dutyRateErrorMessage(err, 'Failed to load customs duty rates.'));
      setRates([]);
    } finally {
      setRatesLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadCustoms();
  }, [loadCustoms]);

  useEffect(() => {
    loadRates();
  }, [loadRates]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const refreshAll = () => {
    loadCustoms();
    loadRates();
    loadRules();
  };

  const openRateModal = (rate: DutyRate | null) => {
    setSelectedRate(rate);
    setRateModalOpen(true);
  };

  const confirmDeleteRate = async () => {
    if (!deleteTarget || deleting || !accessToken) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminDutiesService.deleteDutyRate(deleteTarget.publicId, accessToken);
      showToast('success', `Duty rate for HS ${formatHsCode(deleteTarget.hsCode)} deleted.`);
      setDeleteTarget(null);
      loadRates();
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 404) {
        // Already gone: the list is stale.
        showToast('error', 'This duty rate no longer exists. The list has been refreshed.');
        setDeleteTarget(null);
        loadRates();
      } else {
        setDeleteError(dutyRateErrorMessage(err, 'Failed to delete the duty rate.'));
      }
    } finally {
      setDeleting(false);
    }
  };

  const toggleRule = async (rule: SalesTaxRule) => {
    if (togglingState || !accessToken) return;
    setTogglingState(rule.stateCode);
    try {
      await adminDutiesService.upsertSalesTaxRule(
        rule.stateCode,
        buildSalesTaxRuleRequest(rule.ratePercent, rule.dutiesTaxable, rule.shippingTaxable, !rule.enabled),
        accessToken,
      );
      const label = stateName(rule.stateCode) || rule.stateCode;
      showToast('success', `Sales tax for ${label} ${rule.enabled ? 'disabled' : 'enabled'}.`);
      loadRules();
    } catch (err: unknown) {
      showToast('error', err instanceof Error && err.message ? err.message : 'Failed to update the sales tax rule.');
    } finally {
      setTogglingState(null);
    }
  };

  const classifications = useMemo(() => resolveClassifications(rates), [rates]);

  const filteredRates = useMemo(() => {
    const search = rateQuery.trim().toLowerCase();
    const sorted = [...rates].sort((a, b) => hsCodeDigits(a.hsCode).localeCompare(hsCodeDigits(b.hsCode)));
    if (!search) return sorted;
    const digits = search.replace(/\D/g, '');
    return sorted.filter(
      (rate) =>
        (digits && hsCodeDigits(rate.hsCode).startsWith(digits)) ||
        rate.hsCode.toLowerCase().includes(search) ||
        (rate.description ?? '').toLowerCase().includes(search),
    );
  }, [rates, rateQuery]);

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

  const refreshing = customsLoading || ratesLoading || rulesLoading;
  const customsMissing = !customsLoading && !customsError && !customs?.configured;
  const ratesMissing = !ratesLoading && !ratesError && rates.length === 0;

  return (
    <>
      <div className="duties-page-head">
        <div>
          <h1 className="page-title">Duties &amp; Tax Management</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Configure the customs fee, import duty rates by HS code and state-wise sales tax rules.
          </p>
        </div>
      </div>

      <div className="duties-toolbar">
        <div className="duties-toolbar-actions">
          <button type="button" className="btn ghost" onClick={refreshAll} disabled={refreshing}>
            <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          {tab === 'rates' && (
            <button type="button" className="btn primary" onClick={() => openRateModal(null)}>
              <Plus size={16} /> Add New Rate
            </button>
          )}
          {tab === 'sales-tax' && (
            <button type="button" className="btn primary" onClick={() => openRuleModal('create', null)}>
              <Plus size={16} /> Add New Tax Rule
            </button>
          )}
        </div>

        <nav className="duties-nav" aria-label="Duties and tax sections">
          {DUTIES_TABS.map((item) => {
            const active = tab === item.value;
            const Icon = item.icon;
            const count = item.value === 'rates' ? (ratesLoading ? null : rates.length)
              : item.value === 'sales-tax' ? (rulesLoading ? null : rules.length) : null;
            return (
              <button
                key={item.value}
                type="button"
                className={`duties-nav-btn${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => setTab(item.value)}
              >
                <Icon size={16} />
                <span>{item.label}</span>
                {count !== null && <span className="duties-tab-count">{count}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {(customsMissing || ratesMissing) && (
        <div className="duties-checkout-warning" role="alert">
          <AlertTriangle size={18} />
          <div>
            <b>Checkout is blocked</b>
            <ul>
              {customsMissing && (
                <li>
                  The customs fee is not configured.{' '}
                  <button type="button" className="link-btn" onClick={() => setTab('customs')}>Set it now</button>
                </li>
              )}
              {ratesMissing && (
                <li>
                  No customs duty rates exist, so no product can be checked out.{' '}
                  <button type="button" className="link-btn" onClick={() => setTab('rates')}>Add a rate</button>
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.message}
        </div>
      )}

      {tab === 'customs' && (
        <CustomsFeeSection
          config={customs}
          loading={customsLoading}
          error={customsError}
          onEdit={() => setCustomsModalOpen(true)}
          onRetry={loadCustoms}
        />
      )}

      {tab === 'rates' && (
        <HsClassificationsPanel
          classifications={classifications}
          loading={ratesLoading}
          onConfigure={setClassTarget}
          activeKey={classTarget?.key ?? null}
        />
      )}

      {tab === 'rates' && (
        <div className="panel">
          <div className="duties-section-head">
            <div>
              <h3>Customs Duty Rates ({rates.length})</h3>
              <p className="page-sub duties-panel-sub">
                Every product on sale needs a matching duty rate for its HS code; checkout is blocked for
                products without one. The longest matching HS code is used.
              </p>
            </div>
            <div className="panel-actions duties-filters">
              <label className="duties-search">
                <Search size={14} />
                <input
                  value={rateQuery}
                  onChange={(event) => setRateQuery(event.target.value)}
                  placeholder="Search HS code or description"
                  aria-label="Search duty rates"
                />
              </label>
            </div>
          </div>

          {ratesError && (
            <div className="duties-error-row" style={{ marginBottom: 14 }}>
              <div className="auth-error" style={{ flex: 1 }}>{ratesError}</div>
              <button type="button" className="btn ghost small" onClick={loadRates}>Retry</button>
            </div>
          )}

          <DutyRatesTable
            rates={filteredRates}
            total={rates.length}
            loading={ratesLoading}
            onEdit={(rate) => openRateModal(rate)}
            onDelete={(rate) => {
              setDeleteError('');
              setDeleteTarget(rate);
            }}
            onAdd={() => openRateModal(null)}
          />

          {!ratesLoading && rates.length > 0 && (
            <div className="duties-table-foot">
              Showing <b>{filteredRates.length}</b> of <b>{rates.length}</b> duty rate{rates.length === 1 ? '' : 's'}
            </div>
          )}
        </div>
      )}

      {tab === 'sales-tax' && (
        <>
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

          <div className="panel">
            <div className="duties-section-head">
              <div>
                <h3>State Sales Tax Rules ({rules.length})</h3>
                <p className="page-sub duties-panel-sub">
                  States without an enabled rule are not taxed. Editing a state replaces its existing rule.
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
                <div className="auth-error" style={{ flex: 1 }}>{rulesError}</div>
                <button type="button" className="btn ghost small" onClick={loadRules}>Retry</button>
              </div>
            )}

            <SalesTaxRulesTable
              rules={filteredRules}
              total={rules.length}
              loading={rulesLoading}
              onView={(rule) => openRuleModal('view', rule)}
              onEdit={(rule) => openRuleModal('edit', rule)}
              onToggle={toggleRule}
              togglingState={togglingState}
              onAdd={() => openRuleModal('create', null)}
            />
          </div>
        </>
      )}

      <DutyRateForm
        open={rateModalOpen}
        rate={selectedRate}
        token={accessToken}
        onClose={() => setRateModalOpen(false)}
        onSaved={(_saved, message) => {
          showToast('success', message);
          loadRates();
        }}
        onStale={loadRates}
      />

      <HsClassificationForm
        classification={classTarget}
        rates={rates}
        token={accessToken}
        onClose={() => setClassTarget(null)}
        onSaved={(message) => {
          showToast('success', message);
          loadRates();
        }}
      />

      <DeleteDutyRateDialog
        rate={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          if (deleting) return;
          setDeleteTarget(null);
          setDeleteError('');
        }}
        onConfirm={confirmDeleteRate}
      />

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

'use client';

import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, CreditCard, Gift, Loader2, Search, Wallet } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCurrency } from '../../../context/CurrencyContext';
import { giftCardService } from '../../../services/gift-card.service';
import { moneyMinorUnits } from '../../../lib/currency';
import { useRateLimitCountdown } from '../../../hooks/use-rate-limit-countdown';
import RateLimitNotice from '../../../components/common/RateLimitNotice';
import type {
  GiftCardCheck,
  GiftCardOptions,
  GiftCardPurchasePage,
  GiftCardRedeemed,
  MyRewards,
} from '../../../types/gift-card.types';

const PURCHASES_PAGE_SIZE = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_MAX = 40;

const CARD_STATUS: Record<string, { label: string; tone: string }> = {
  ACTIVE: { label: 'Active', tone: 'green' },
  REDEEMED: { label: 'Redeemed', tone: 'blue' },
  DISABLED: { label: 'Disabled', tone: 'red' },
  EXPIRED: { label: 'Expired', tone: 'gray' },
};

const PURCHASE_STATUS: Record<string, { label: string; tone: string }> = {
  PENDING: { label: 'Awaiting payment', tone: 'saffron' },
  PAID: { label: 'Paid', tone: 'green' },
  FAILED: { label: 'Failed', tone: 'red' },
  REFUNDED: { label: 'Refunded', tone: 'gray' },
};

function statusOf(error: unknown): number | undefined {
  const status = error && typeof error === 'object' ? (error as { status?: unknown }).status : undefined;
  return typeof status === 'number' ? status : undefined;
}

function backendMessage(error: unknown, fallback: string): string {
  if (statusOf(error) === undefined && error instanceof TypeError) {
    return 'We could not reach the store. Check your connection and try again.';
  }
  return error instanceof Error && error.message.trim() ? error.message.trim() : fallback;
}

function formatDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

/** PayPal's approval page only; anything else is not followed. */
function safeApproveUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && (host === 'paypal.com' || host.endsWith('.paypal.com')) ? url.toString() : null;
  } catch {
    return null;
  }
}

function minorToNumber(minor: number | null | undefined): number | null {
  return typeof minor === 'number' && Number.isFinite(minor) ? minor / 100 : null;
}

export default function GiftCardsPage() {
  const { accessToken, user, logout } = useAuth();
  const { formatCharge, format, isConverted } = useCurrency();

  const [options, setOptions] = useState<GiftCardOptions | null>(null);
  const [optionsError, setOptionsError] = useState('');
  const [rewards, setRewards] = useState<MyRewards | null>(null);
  const [rewardsLoading, setRewardsLoading] = useState(true);

  // Buy
  const [amountInput, setAmountInput] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [buyErrors, setBuyErrors] = useState<Record<string, string>>({});
  const [buyError, setBuyError] = useState('');
  const [buying, setBuying] = useState(false);
  const buyingRef = useRef(false);

  // Check / redeem
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [checkResult, setCheckResult] = useState<GiftCardCheck | null>(null);
  const [redeemResult, setRedeemResult] = useState<GiftCardRedeemed | null>(null);
  const [codeBusy, setCodeBusy] = useState<'check' | 'redeem' | null>(null);
  const codeBusyRef = useRef(false);
  // Each button waits out its own 429, for as long as the backend's Retry-After says.
  const sessionKey = String(user?.id ?? user?.email ?? '');
  const checkLimit = useRateLimitCountdown(sessionKey);
  const redeemLimit = useRateLimitCountdown(sessionKey);

  // Purchases
  const [purchases, setPurchases] = useState<GiftCardPurchasePage | null>(null);
  const [purchasesPage, setPurchasesPage] = useState(0);
  const [purchasesLoading, setPurchasesLoading] = useState(true);
  const [purchasesError, setPurchasesError] = useState('');

  const handleUnauthorized = useCallback((error: unknown) => {
    if (statusOf(error) === 401) {
      logout();
      return true;
    }
    return false;
  }, [logout]);

  useEffect(() => {
    if (user?.fullName) setSenderName((current) => current || String(user.fullName));
  }, [user?.fullName]);

  useEffect(() => {
    const controller = new AbortController();
    giftCardService.options(controller.signal)
      .then((data) => {
        setOptions(data);
        const first = data?.presetAmounts?.[0];
        const preset = minorToNumber(moneyMinorUnits(first));
        if (preset != null) setAmountInput((current) => current || String(preset));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setOptionsError(backendMessage(error, 'Gift card options could not be loaded.'));
      });
    return () => controller.abort();
  }, []);

  const loadRewards = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) return;
    setRewardsLoading(true);
    try {
      const data = await giftCardService.myRewards(accessToken, signal);
      if (!signal?.aborted) setRewards(data);
    } catch (error: unknown) {
      if (signal?.aborted) return;
      if (!handleUnauthorized(error)) setRewards(null);
    } finally {
      if (!signal?.aborted) setRewardsLoading(false);
    }
  }, [accessToken, handleUnauthorized]);

  useEffect(() => {
    const controller = new AbortController();
    void loadRewards(controller.signal);
    return () => controller.abort();
  }, [loadRewards]);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setPurchasesLoading(true);
    setPurchasesError('');
    giftCardService.listPurchases(purchasesPage, PURCHASES_PAGE_SIZE, accessToken, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.content.length === 0 && purchasesPage > 0 && data.totalPages > 0 && purchasesPage >= data.totalPages) {
          setPurchasesPage(data.totalPages - 1);
          return;
        }
        setPurchases(data);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || handleUnauthorized(error)) return;
        setPurchasesError(backendMessage(error, 'Your gift card purchases could not be loaded.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setPurchasesLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, purchasesPage, handleUnauthorized]);

  const minAmount = minorToNumber(moneyMinorUnits(options?.minAmount));
  const maxAmount = minorToNumber(moneyMinorUnits(options?.maxAmount));
  const presets = (options?.presetAmounts ?? [])
    .map((money) => ({ money, value: minorToNumber(moneyMinorUnits(money)) }))
    .filter((preset): preset is { money: NonNullable<typeof preset.money>; value: number } => preset.value != null && preset.value > 0);
  const purchaseEnabled = options?.purchaseEnabled === true;
  const redeemEnabled = options?.redeemEnabled === true;
  const storeCreditOff = rewards?.storeCreditEnabled === false;

  function validatePurchase(): Record<string, string> {
    const errors: Record<string, string> = {};
    const amount = Number(amountInput);
    if (!amountInput.trim() || !Number.isFinite(amount) || amount <= 0) errors.amount = 'Choose or enter an amount.';
    else if (Math.round(amount * 100) !== amount * 100) errors.amount = 'Use at most two decimal places.';
    else if (minAmount != null && amount < minAmount) errors.amount = `The minimum is ${formatCharge(options?.minAmount)}.`;
    else if (maxAmount != null && amount > maxAmount) errors.amount = `The maximum is ${formatCharge(options?.maxAmount)}.`;
    const email = recipientEmail.trim();
    if (!email) errors.recipientEmail = 'Enter the recipient’s email address.';
    else if (!EMAIL_PATTERN.test(email)) errors.recipientEmail = 'Enter a valid email address.';
    if (!recipientName.trim()) errors.recipientName = 'Enter the recipient’s name.';
    if (!senderName.trim()) errors.senderName = 'Enter your name as it should appear on the card.';
    return errors;
  }

  async function submitPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (buyingRef.current || !accessToken || !purchaseEnabled) return;
    const errors = validatePurchase();
    setBuyErrors(errors);
    setBuyError('');
    if (Object.keys(errors).length > 0) return;

    buyingRef.current = true;
    setBuying(true);
    let leaving = false;
    try {
      const purchase = await giftCardService.createPurchase({
        amount: Number(amountInput),
        recipientEmail: recipientEmail.trim(),
        recipientName: recipientName.trim(),
        senderName: senderName.trim(),
        ...(message.trim() ? { message: message.trim() } : {}),
        platform: 'WEB',
      }, accessToken);
      const approveUrl = safeApproveUrl(purchase.approveUrl);
      if (!approveUrl) {
        setBuyError('PayPal did not return a payment link. Please try again in a moment.');
        return;
      }
      // PayPal sends the buyer back to /payment/return?giftCard={purchaseId}&token=…, which captures it.
      leaving = true;
      window.location.assign(approveUrl);
    } catch (error: unknown) {
      if (handleUnauthorized(error)) return;
      const status = statusOf(error);
      setBuyError(status === 429
        ? 'Too many attempts. Please wait a few minutes and try again.'
        : backendMessage(error, 'The gift card could not be created. Please try again.'));
    } finally {
      if (!leaving) {
        buyingRef.current = false;
        setBuying(false);
      }
    }
  }

  async function runCode(kind: 'check' | 'redeem') {
    const limit = kind === 'check' ? checkLimit : redeemLimit;
    if (codeBusyRef.current || !accessToken || limit.active) return;
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setCodeError('Enter a gift card code.');
      return;
    }
    codeBusyRef.current = true;
    setCodeBusy(kind);
    setCodeError('');
    limit.reset();
    setCheckResult(null);
    setRedeemResult(null);
    try {
      if (kind === 'check') {
        setCheckResult(await giftCardService.check(trimmed, accessToken));
      } else {
        const result = await giftCardService.redeem(trimmed, accessToken);
        setRedeemResult(result);
        setCode('');
        // The balance shown comes from the server, never added up here.
        if (result?.storeCreditBalance) setRewards((prev) => ({ ...(prev ?? {}), storeCreditBalance: result.storeCreditBalance }));
        void loadRewards();
      }
    } catch (error: unknown) {
      if (handleUnauthorized(error)) return;
      // 429: the countdown shows its own message; the code stays in the field.
      if (limit.handleError(error)) return;
      const status = statusOf(error);
      if (status === 409) {
        setCodeError(backendMessage(error, 'This gift card has already been used.'));
      } else {
        // 400 unknown code; 422 expired, disabled, or store credit is off: the backend's own text.
        setCodeError(backendMessage(error, kind === 'check' ? 'This gift card could not be checked.' : 'This gift card could not be redeemed.'));
      }
    } finally {
      codeBusyRef.current = false;
      setCodeBusy(null);
    }
  }

  const checkStatus = checkResult?.status ? CARD_STATUS[String(checkResult.status).toUpperCase()] : undefined;
  const balance = rewards?.storeCreditBalance;

  return (
    <section className="account-card gift-cards-page">
      <header className="orders-page-head gift-cards-head">
        <div>
          <h1>Gift cards</h1>
          <p className="gift-cards-sub">Send a gift card by email, or redeem one to add it to your store credit.</p>
        </div>
        <div className="gift-cards-balance" aria-live="polite">
          <Wallet size={18} aria-hidden="true" />
          <span>
            <small>Store credit</small>
            <b>{rewardsLoading && !rewards ? '…' : balance ? formatCharge(balance) : formatCharge({ amount: '0.00', amountMinor: 0, currency: 'USD' })}</b>
          </span>
        </div>
      </header>
      {storeCreditOff && (
        <p className="gift-cards-note">Store credit is currently switched off, so it can’t be used at checkout right now.</p>
      )}
      {!storeCreditOff && balance && (moneyMinorUnits(balance) ?? 0) > 0 && (
        <p className="gift-cards-note">Use your store credit at checkout with the “Use store credit” option.</p>
      )}
      {optionsError && <div className="auth-error gift-cards-error" role="alert">{optionsError}</div>}

      <div className="gift-cards-grid">
        <article className="gift-cards-panel">
          <h2><Gift size={17} aria-hidden="true" /> Buy a gift card</h2>
          {!options && !optionsError ? (
            <p className="muted"><Loader2 size={14} className="spin" aria-hidden="true" /> Loading…</p>
          ) : !purchaseEnabled ? (
            <p className="muted">Gift card purchases aren’t available right now. Please check back later.</p>
          ) : (
            <form className="gift-cards-form" onSubmit={submitPurchase} noValidate>
              <fieldset disabled={buying}>
                <legend>Amount (USD)</legend>
                {presets.length > 0 && (
                  <div className="gift-cards-presets" role="group" aria-label="Preset amounts">
                    {presets.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        className={`gift-cards-preset${Number(amountInput) === preset.value ? ' is-active' : ''}`}
                        aria-pressed={Number(amountInput) === preset.value}
                        onClick={() => { setAmountInput(String(preset.value)); setBuyErrors((prev) => ({ ...prev, amount: '' })); }}
                      >
                        {formatCharge(preset.money)}
                      </button>
                    ))}
                  </div>
                )}
                <label className="field">
                  <span>Or enter an amount</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min={minAmount ?? undefined}
                    max={maxAmount ?? undefined}
                    value={amountInput}
                    onChange={(event) => { setAmountInput(event.target.value); setBuyErrors((prev) => ({ ...prev, amount: '' })); }}
                    aria-invalid={Boolean(buyErrors.amount)}
                  />
                  {(options?.minAmount || options?.maxAmount) && (
                    <small className="field-hint">
                      {options?.minAmount ? formatCharge(options.minAmount) : ''}{options?.minAmount && options?.maxAmount ? ' – ' : ''}{options?.maxAmount ? formatCharge(options.maxAmount) : ''}
                      {isConverted && Number(amountInput) > 0 ? ` · about ${format({ amount: Number(amountInput).toFixed(2), amountMinor: Math.round(Number(amountInput) * 100), currency: 'USD' })}` : ''}
                      {options?.validityDays ? ` · valid for ${options.validityDays} days` : ''}
                    </small>
                  )}
                  {buyErrors.amount && <small className="gift-cards-field-error">{buyErrors.amount}</small>}
                </label>
              </fieldset>
              <fieldset disabled={buying}>
                <legend>Recipient</legend>
                <label className="field">
                  <span>Recipient name</span>
                  <input value={recipientName} maxLength={80} onChange={(event) => setRecipientName(event.target.value)} aria-invalid={Boolean(buyErrors.recipientName)} autoComplete="off" />
                  {buyErrors.recipientName && <small className="gift-cards-field-error">{buyErrors.recipientName}</small>}
                </label>
                <label className="field">
                  <span>Recipient email</span>
                  <input type="email" value={recipientEmail} maxLength={254} onChange={(event) => setRecipientEmail(event.target.value)} aria-invalid={Boolean(buyErrors.recipientEmail)} autoComplete="off" />
                  <small className="field-hint">The code is emailed here once payment is confirmed. It can be your own address.</small>
                  {buyErrors.recipientEmail && <small className="gift-cards-field-error">{buyErrors.recipientEmail}</small>}
                </label>
                <label className="field">
                  <span>From (your name)</span>
                  <input value={senderName} maxLength={80} onChange={(event) => setSenderName(event.target.value)} aria-invalid={Boolean(buyErrors.senderName)} />
                  {buyErrors.senderName && <small className="gift-cards-field-error">{buyErrors.senderName}</small>}
                </label>
                <label className="field">
                  <span>Personal message (optional)</span>
                  <textarea value={message} maxLength={500} rows={3} onChange={(event) => setMessage(event.target.value)} />
                  <small className="field-hint">{message.length}/500</small>
                </label>
              </fieldset>
              {buyError && <div className="auth-error" role="alert">{buyError}</div>}
              <button className="btn primary gift-cards-submit" type="submit" disabled={buying}>
                {buying ? <><Loader2 size={15} className="spin" aria-hidden="true" /> Opening PayPal…</> : <><CreditCard size={15} aria-hidden="true" /> Continue to PayPal</>}
              </button>
            </form>
          )}
        </article>

        <article className="gift-cards-panel">
          <h2><Wallet size={17} aria-hidden="true" /> Redeem a gift card</h2>
          {!options && !optionsError ? (
            <p className="muted"><Loader2 size={14} className="spin" aria-hidden="true" /> Loading…</p>
          ) : !redeemEnabled ? (
            <p className="muted">Redeeming gift cards isn’t available right now. Please check back later.</p>
          ) : (
            <form className="gift-cards-form" onSubmit={(event) => { event.preventDefault(); void runCode('redeem'); }} noValidate>
              <label className="field">
                <span>Gift card code</span>
                <input
                  value={code}
                  maxLength={CODE_MAX}
                  placeholder="ABCD-EFGH-JKLM-NPQR"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => { setCode(event.target.value.toUpperCase()); setCodeError(''); }}
                  disabled={codeBusy !== null}
                  aria-invalid={Boolean(codeError)}
                />
              </label>
              <p className="field-hint">Redeeming adds the card’s full value to your store credit.</p>
              <div className="gift-cards-actions">
                <button className="btn ghost" type="button" onClick={() => void runCode('check')} disabled={codeBusy !== null || checkLimit.active}>
                  {codeBusy === 'check' ? <Loader2 size={15} className="spin" aria-hidden="true" /> : <Search size={15} aria-hidden="true" />} Check balance
                </button>
                <button className="btn primary" type="submit" disabled={codeBusy !== null || redeemLimit.active}>
                  {codeBusy === 'redeem' ? <><Loader2 size={15} className="spin" aria-hidden="true" /> Redeeming…</> : 'Redeem'}
                </button>
              </div>
              <RateLimitNotice limit={checkLimit} />
              <RateLimitNotice limit={redeemLimit} />
              {codeError && <div className="auth-error" role="alert">{codeError}</div>}
              {checkResult && (
                <div className="gift-cards-result" role="status">
                  <span>
                    {checkStatus ? <span className={`badge ${checkStatus.tone}`}>{checkStatus.label}</span> : checkResult.status ? <span className="badge gray">{String(checkResult.status)}</span> : null}
                  </span>
                  <span><small>Value</small><b>{formatCharge(checkResult.amount) || '—'}</b></span>
                  <span><small>Expires</small><b>{formatDate(checkResult.expiresAt) || 'Never'}</b></span>
                </div>
              )}
              {redeemResult && (
                <div className="orders-success-note" role="status">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  {redeemResult.amount ? <> {formatCharge(redeemResult.amount)} was added to your store credit.</> : ' The gift card was added to your store credit.'}
                  {redeemResult.storeCreditBalance && <> New balance: <b>{formatCharge(redeemResult.storeCreditBalance)}</b>.</>}
                </div>
              )}
            </form>
          )}
        </article>
      </div>

      <article className="gift-cards-panel gift-cards-history">
        <h2>Gift cards you bought</h2>
        {purchasesError && <div className="auth-error" role="alert">{purchasesError}</div>}
        {purchasesLoading && !purchases ? (
          <p className="muted"><Loader2 size={14} className="spin" aria-hidden="true" /> Loading…</p>
        ) : purchases && purchases.content.length === 0 ? (
          <p className="muted">You haven’t bought any gift cards yet.</p>
        ) : purchases ? (
          <>
            <ul className="gift-cards-purchases">
              {purchases.content.map((purchase) => {
                const status = PURCHASE_STATUS[String(purchase.status || '').toUpperCase()];
                return (
                  <li key={purchase.purchaseId}>
                    <div>
                      <b>{formatCharge(purchase.amount) || '—'}</b>
                      <small>
                        To {purchase.recipientName || purchase.recipientEmail || '—'}
                        {purchase.recipientName && purchase.recipientEmail ? ` · ${purchase.recipientEmail}` : ''}
                      </small>
                      <small>
                        {formatDate(purchase.paidAt || purchase.createdAt)}
                        {purchase.cardLast4 ? ` · Card ending ${purchase.cardLast4}` : ''}
                      </small>
                    </div>
                    {status ? <span className={`badge ${status.tone}`}>{status.label}</span> : purchase.status ? <span className="badge gray">{String(purchase.status)}</span> : null}
                  </li>
                );
              })}
            </ul>
            {purchases.totalPages > 1 && (
              <div className="orders-pagination">
                <button className="orders-page-button" type="button" onClick={() => setPurchasesPage((p) => Math.max(0, p - 1))} disabled={purchasesLoading || purchasesPage <= 0}>
                  <ChevronLeft size={15} /> Previous
                </button>
                <span>Page {purchasesPage + 1} of {purchases.totalPages}</span>
                <button className="orders-page-button" type="button" onClick={() => setPurchasesPage((p) => p + 1)} disabled={purchasesLoading || purchasesPage + 1 >= purchases.totalPages}>
                  Next <ChevronRight size={15} />
                </button>
              </div>
            )}
          </>
        ) : null}
      </article>
    </section>
  );
}

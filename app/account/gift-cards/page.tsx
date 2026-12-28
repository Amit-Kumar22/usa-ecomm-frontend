'use client';

import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CreditCard, Gift, Loader2, Mail, RefreshCw, Search, Wallet } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCurrency } from '../../../context/CurrencyContext';
import { giftCardService } from '../../../services/gift-card.service';
import { moneyMinorUnits } from '../../../lib/currency';
import {
  formatGiftCardDate,
  GIFT_CARD_CODE_MAX,
  giftCardErrorMessage,
  giftCardErrorStatus,
  paypalApproveUrl,
  pendingApproveUrl,
  purchaseStatusInfo,
} from '../../../lib/gift-cards';
import { useGiftCardCode } from '../../../hooks/use-gift-card-code';
import { GiftCardCheckResult, GiftCardRedeemedNote } from '../../../components/gift-cards/GiftCardResult';
import RateLimitNotice from '../../../components/common/RateLimitNotice';
import type {
  GiftCardOptions,
  GiftCardPurchasePage,
  MyRewards,
} from '../../../types/gift-card.types';

const PURCHASES_PAGE_SIZE = 20;
/** Coming back to the tab re-reads the store's settings, at most this often. */
const OPTIONS_REFRESH_MS = 10_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function minorToNumber(minor: number | null | undefined): number | null {
  return typeof minor === 'number' && Number.isFinite(minor) ? minor / 100 : null;
}

/** The preset amounts a customer can really buy: within the store's minimum and maximum. */
function usablePresets(options: GiftCardOptions | null) {
  const min = minorToNumber(moneyMinorUnits(options?.minAmount));
  const max = minorToNumber(moneyMinorUnits(options?.maxAmount));
  return (options?.presetAmounts ?? [])
    .map((money) => ({ money, value: minorToNumber(moneyMinorUnits(money)) }))
    .filter((preset): preset is { money: NonNullable<typeof preset.money>; value: number } => (
      preset.value != null && preset.value > 0 && (min == null || preset.value >= min) && (max == null || preset.value <= max)
    ));
}

function PanelSkeleton({ rows }: { rows: number }) {
  return (
    <div className="gift-cards-skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <span key={i} className="skeleton" />)}
    </div>
  );
}

function CodeField({ card, inputRef }: { card: ReturnType<typeof useGiftCardCode>; inputRef?: React.Ref<HTMLInputElement> }) {
  return (
    <label className="field">
      <span>Gift card code</span>
      <input
        ref={inputRef}
        value={card.code}
        maxLength={GIFT_CARD_CODE_MAX}
        placeholder="ABCD-EFGH-JKLM-NPQR"
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => card.setCode(event.target.value)}
        disabled={card.busy !== null}
        aria-invalid={Boolean(card.error)}
      />
    </label>
  );
}

/** A picture of the card being bought, from what is typed in the form. It never shows a code. */
function GiftCardPreview({ amount, to, from, message }: { amount?: string; to?: string; from?: string; message?: string }) {
  return (
    <div className="gift-cards-preview" aria-hidden="true">
      <div className="gift-cards-preview-top">
        <img src="/logo.jpeg" alt="" width={24} height={24} /> Gift card <Gift size={16} />
      </div>
      {amount && <div className="gift-cards-preview-amount">{amount}</div>}
      <div className="gift-cards-preview-text">
        {message && <em>{message}</em>}
        {to && <span>To: {to}</span>}
        {from && <span>From: {from}</span>}
        {!to && !message && <span>Delivered by email</span>}
      </div>
    </div>
  );
}

export default function GiftCardsPage() {
  const { accessToken, user, logout } = useAuth();
  const { formatCharge, format, isConverted } = useCurrency();

  const [options, setOptions] = useState<GiftCardOptions | null>(null);
  const [optionsError, setOptionsError] = useState('');
  const [rewards, setRewards] = useState<MyRewards | null>(null);
  const [rewardsLoading, setRewardsLoading] = useState(true);
  const [rewardsFailed, setRewardsFailed] = useState(false);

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

  // Purchases
  const [purchases, setPurchases] = useState<GiftCardPurchasePage | null>(null);
  const [purchasesPage, setPurchasesPage] = useState(0);
  const [purchasesLoading, setPurchasesLoading] = useState(true);
  const [purchasesError, setPurchasesError] = useState('');
  const [purchasesTry, setPurchasesTry] = useState(0);

  const handleUnauthorized = useCallback((error: unknown) => {
    if (giftCardErrorStatus(error) === 401) {
      logout();
      return true;
    }
    return false;
  }, [logout]);

  // Check and redeem each have their own field.
  const checkCard = useGiftCardCode(logout);
  const redeemCard = useGiftCardCode(logout);
  const redeemInputRef = useRef<HTMLInputElement>(null);

  // Coming back from PayPal with the browser's Back button can restore this page as it was left.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      buyingRef.current = false;
      setBuying(false);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  useEffect(() => {
    if (user?.fullName) setSenderName((current) => current || String(user.fullName));
  }, [user?.fullName]);

  const [optionsTry, setOptionsTry] = useState(0);
  const optionsReadAt = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    optionsReadAt.current = Date.now();
    giftCardService.options(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setOptions(data);
        setOptionsError('');
        const preset = usablePresets(data)[0];
        if (preset) setAmountInput((current) => current || String(preset.value));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setOptionsError(giftCardErrorMessage(error, 'Gift card options could not be loaded.'));
      });
    return () => controller.abort();
  }, [optionsTry]);

  // The store can switch buying or redeeming on or off while this page is open.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - optionsReadAt.current > OPTIONS_REFRESH_MS) setOptionsTry((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  const loadRewards = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) return;
    setRewardsLoading(true);
    try {
      const data = await giftCardService.myRewards(accessToken, signal);
      if (!signal?.aborted) { setRewards(data); setRewardsFailed(false); }
    } catch (error: unknown) {
      if (signal?.aborted) return;
      if (!handleUnauthorized(error)) setRewardsFailed(true);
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
        setPurchasesError(giftCardErrorMessage(error, 'Your gift card purchases could not be loaded.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setPurchasesLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, purchasesPage, purchasesTry, handleUnauthorized]);

  const minAmount = minorToNumber(moneyMinorUnits(options?.minAmount));
  const maxAmount = minorToNumber(moneyMinorUnits(options?.maxAmount));
  const presets = usablePresets(options);
  const purchaseEnabled = options?.purchaseEnabled === true;
  const redeemEnabled = options?.redeemEnabled === true;
  const storeCreditOff = rewards?.storeCreditEnabled === false;

  function validatePurchase(): Record<string, string> {
    const errors: Record<string, string> = {};
    const amount = Number(amountInput);
    if (!amountInput.trim() || !Number.isFinite(amount) || amount <= 0) errors.amount = 'Choose or enter an amount.';
    else if (!/^\d*(\.\d{1,2})?$/.test(amountInput.trim())) errors.amount = 'Use at most two decimal places.';
    else if (minAmount != null && amount < minAmount) errors.amount = `The minimum is ${formatCharge(options?.minAmount)}.`;
    else if (maxAmount != null && amount > maxAmount) errors.amount = `The maximum is ${formatCharge(options?.maxAmount)}.`;
    const email = recipientEmail.trim();
    if (!email) errors.recipientEmail = 'Enter the recipient’s email address.';
    else if (!EMAIL_PATTERN.test(email)) errors.recipientEmail = 'Enter a valid email address.';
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
        ...(recipientName.trim() ? { recipientName: recipientName.trim() } : {}),
        ...(senderName.trim() ? { senderName: senderName.trim() } : {}),
        ...(message.trim() ? { message: message.trim() } : {}),
        platform: 'WEB',
      }, accessToken);
      const approveUrl = paypalApproveUrl(purchase.approveUrl);
      if (!approveUrl) {
        setBuyError('PayPal did not return a payment link. Please try again in a moment.');
        return;
      }
      // PayPal sends the buyer back to /payment/return?giftCard={purchaseId}&token=…, which captures it.
      leaving = true;
      window.location.assign(approveUrl);
    } catch (error: unknown) {
      if (handleUnauthorized(error)) return;
      // 422 can mean buying was switched off meanwhile: read the settings again.
      if (giftCardErrorStatus(error) === 422) setOptionsTry((n) => n + 1);
      setBuyError(giftCardErrorStatus(error) === 429
        ? 'Too many attempts. Please wait a few minutes and try again.'
        : giftCardErrorMessage(error, 'The gift card could not be created. Please try again.'));
    } finally {
      if (!leaving) {
        buyingRef.current = false;
        setBuying(false);
      }
    }
  }

  async function redeem() {
    const result = await redeemCard.redeem();
    if (!result) return;
    // A card checked before this may be the one just used: its result would still say Active.
    checkCard.setCode('');
    // The balance shown comes from the server, never added up here.
    if (result.storeCreditBalance) setRewards((prev) => ({ ...(prev ?? {}), storeCreditBalance: result.storeCreditBalance }));
    void loadRewards();
  }

  /** Puts a checked card's code in the redeem field; the customer still confirms there. */
  function redeemCheckedCard() {
    redeemCard.setCode(checkCard.code);
    redeemInputRef.current?.focus();
  }

  const typedAmount = Number(amountInput);
  const previewAmount = typedAmount > 0 && Number.isFinite(typedAmount)
    ? formatCharge({ amount: typedAmount.toFixed(2), amountMinor: Math.round(typedAmount * 100), currency: 'USD' })
    : '';
  const optionsLoading = !options && !optionsError;
  const balance = rewards?.storeCreditBalance;

  return (
    <section className="account-card gift-cards-page">
      <header className="orders-page-head gift-cards-head">
        <div className="gift-cards-title">
          <span className="gift-cards-icon"><Gift size={18} aria-hidden="true" /></span>
          <div>
            <h1>Gift cards</h1>
            <p className="gift-cards-sub">Send a gift card by email, or redeem one to add it to your store credit.</p>
          </div>
        </div>
        <div className="gift-cards-balance" aria-live="polite">
          <Wallet size={16} aria-hidden="true" />
          <span>
            <small>Store credit</small>
            <b>{rewardsLoading && !rewards ? '…' : !rewards ? '—' : balance ? formatCharge(balance) : formatCharge({ amount: '0.00', amountMinor: 0, currency: 'USD' })}</b>
          </span>
        </div>
      </header>
      {rewardsFailed && (
        <div className="auth-error gift-cards-error" role="alert">
          Your store credit could not be loaded.
          <button type="button" className="btn ghost small" onClick={() => void loadRewards()} disabled={rewardsLoading}><RefreshCw size={13} /> Try again</button>
        </div>
      )}
      {storeCreditOff && (
        <p className="gift-cards-note">Store credit is currently switched off, so it can’t be used at checkout right now.</p>
      )}
      {!storeCreditOff && balance && (moneyMinorUnits(balance) ?? 0) > 0 && (
        <p className="gift-cards-note">Use your store credit at checkout with the “Use store credit” option.</p>
      )}
      {optionsError && (
        <div className="auth-error gift-cards-error" role="alert">
          {optionsError}
          <button type="button" className="btn ghost small" onClick={() => { setOptionsError(''); setOptionsTry((n) => n + 1); }}><RefreshCw size={13} /> Try again</button>
        </div>
      )}

      <p className="gift-cards-received">
        <Mail size={15} aria-hidden="true" />
        <span><b>Received a gift card?</b> Enter its code below, from your email or the person who gave it to you. Cards sent to you do not appear here by themselves.</span>
      </p>

      <div className="gift-cards-pair">
        <article className="gift-cards-panel">
          <h2><Search size={15} aria-hidden="true" /> Check a gift card</h2>
          <form className="gift-cards-form" onSubmit={(event) => { event.preventDefault(); void checkCard.check(); }} noValidate>
            <div className="gift-cards-code-row">
              <CodeField card={checkCard} />
              <button className="btn ghost gift-cards-submit" type="submit" disabled={checkCard.busy !== null || checkCard.checkLimit.active}>
                {checkCard.busy ? <><Loader2 size={14} className="spin" aria-hidden="true" /> Checking…</> : 'Check balance'}
              </button>
            </div>
            <RateLimitNotice limit={checkCard.checkLimit} />
            {checkCard.error && <div className="auth-error" role="alert">{checkCard.error}</div>}
            {checkCard.checked && (
              <GiftCardCheckResult card={checkCard.checked}>
                {redeemEnabled && String(checkCard.checked.status).toUpperCase() === 'ACTIVE' && (
                  <button type="button" className="btn ghost small" onClick={redeemCheckedCard}>Redeem this card</button>
                )}
              </GiftCardCheckResult>
            )}
          </form>
        </article>

        <article className="gift-cards-panel">
          <h2><Wallet size={15} aria-hidden="true" /> Redeem your gift card</h2>
          {optionsLoading ? (
            <PanelSkeleton rows={2} />
          ) : !options ? (
            <p className="muted">This could not be loaded. Please try again.</p>
          ) : !redeemEnabled ? (
            <p className="muted">The store has paused redeeming for now, so please keep your code. You can still check your card’s value and expiry date.</p>
          ) : (
            <form className="gift-cards-form" onSubmit={(event) => { event.preventDefault(); void redeem(); }} noValidate>
              <div className="gift-cards-code-row">
                <CodeField card={redeemCard} inputRef={redeemInputRef} />
                <button className="btn primary gift-cards-submit" type="submit" disabled={redeemCard.busy !== null || redeemCard.redeemLimit.active}>
                  {redeemCard.busy ? <><Loader2 size={14} className="spin" aria-hidden="true" /> Redeeming…</> : 'Redeem gift card'}
                </button>
              </div>
              <p className="field-hint">Redeeming adds the card’s full value to your store credit.</p>
              <RateLimitNotice limit={redeemCard.redeemLimit} />
              {redeemCard.error && <div className="auth-error" role="alert">{redeemCard.error}</div>}
              {redeemCard.redeemed && <GiftCardRedeemedNote result={redeemCard.redeemed} />}
            </form>
          )}
        </article>
      </div>

      <article className="gift-cards-panel">
        <h2><Gift size={15} aria-hidden="true" /> Buy a gift card</h2>
        {optionsLoading ? (
          <PanelSkeleton rows={5} />
        ) : !options ? (
          <p className="muted">This could not be loaded. Please try again.</p>
        ) : !purchaseEnabled ? (
          <div className="gift-cards-off">
            <GiftCardPreview />
            <p className="muted">Gift card purchases aren’t available right now. Please check back later.</p>
          </div>
        ) : (
          <form className="gift-cards-form gift-cards-buy" onSubmit={submitPurchase} noValidate>
            <div className="gift-cards-fields">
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
                <label className="field gift-cards-custom">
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
              <fieldset className="gift-cards-recipient" disabled={buying}>
                <legend>Recipient</legend>
                <label className="field">
                  <span>Recipient name (optional)</span>
                  <input value={recipientName} maxLength={80} onChange={(event) => setRecipientName(event.target.value)} autoComplete="off" />
                </label>
                <label className="field">
                  <span>Recipient email</span>
                  <input type="email" value={recipientEmail} maxLength={254} onChange={(event) => { setRecipientEmail(event.target.value); setBuyErrors((prev) => ({ ...prev, recipientEmail: '' })); }} aria-invalid={Boolean(buyErrors.recipientEmail)} autoComplete="off" />
                  <small className="field-hint">The code is emailed here once payment is confirmed. It can be your own address.</small>
                  {buyErrors.recipientEmail && <small className="gift-cards-field-error">{buyErrors.recipientEmail}</small>}
                </label>
                <label className="field">
                  <span>From (your name, optional)</span>
                  <input value={senderName} maxLength={80} onChange={(event) => setSenderName(event.target.value)} />
                </label>
                <label className="field">
                  <span>Personal message (optional)</span>
                  <textarea value={message} maxLength={500} rows={2} onChange={(event) => setMessage(event.target.value)} />
                  <small className="field-hint">{message.length}/500</small>
                </label>
              </fieldset>
            </div>
            <div className="gift-cards-pay-box">
              <GiftCardPreview amount={previewAmount} to={recipientName.trim() || recipientEmail.trim()} from={senderName.trim()} message={message.trim()} />
              {buyError && <div className="auth-error" role="alert">{buyError}</div>}
              <p className="field-hint">You’ll pay securely with PayPal. The code is only sent once the payment is confirmed.</p>
              <button className="btn primary gift-cards-submit" type="submit" disabled={buying}>
                {buying ? <><Loader2 size={14} className="spin" aria-hidden="true" /> Opening PayPal…</> : <><CreditCard size={14} aria-hidden="true" /> Purchase gift card</>}
              </button>
            </div>
          </form>
        )}
      </article>

      <article className="gift-cards-panel gift-cards-history">
        <h2>My gift card purchases</h2>
        {purchasesError && (
          <div className="auth-error gift-cards-error" role="alert">
            {purchasesError}
            <button type="button" className="btn ghost small" onClick={() => setPurchasesTry((n) => n + 1)}><RefreshCw size={13} /> Try again</button>
          </div>
        )}
        {purchasesLoading && !purchases ? (
          <PanelSkeleton rows={4} />
        ) : purchases && purchases.content.length === 0 ? (
          <div className="gift-cards-empty">
            <span><Gift size={16} aria-hidden="true" /></span>
            <b>You haven’t bought any gift cards yet.</b>
            <small>Cards you buy will be listed here with their payment status.</small>
          </div>
        ) : purchases ? (
          <>
            <table className={`gift-cards-table${purchasesLoading ? ' is-loading' : ''}`} aria-busy={purchasesLoading}>
              <thead>
                <tr><th>Purchased</th><th>Recipient</th><th>Email</th><th>Amount</th><th>Card</th><th>Status</th><th>Paid</th></tr>
              </thead>
              <tbody>
                {purchases.content.map((purchase) => {
                  const status = purchaseStatusInfo(purchase.status);
                  const payUrl = pendingApproveUrl(purchase);
                  return (
                    <tr key={purchase.purchaseId}>
                      <td data-label="Purchased" className="is-nowrap">{formatGiftCardDate(purchase.createdAt) || '—'}</td>
                      <td data-label="Recipient">{purchase.recipientName || '—'}</td>
                      <td data-label="Email" className="is-email">{purchase.recipientEmail || '—'}</td>
                      <td data-label="Amount"><b>{formatCharge(purchase.amount) || '—'}</b></td>
                      <td data-label="Card" className="is-nowrap">{purchase.cardLast4 ? `•••• ${purchase.cardLast4}` : '—'}</td>
                      <td data-label="Status">
                        <span className="gift-cards-status">
                          <span className={`badge ${status.tone}`}>{status.label}</span>
                          {payUrl && <a className="gift-cards-pay" href={payUrl}>Continue payment</a>}
                        </span>
                      </td>
                      <td data-label="Paid" className="is-nowrap">{formatGiftCardDate(purchase.paidAt) || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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

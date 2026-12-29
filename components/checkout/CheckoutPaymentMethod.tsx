import { Check } from 'lucide-react';

/** PayPal is the store's only payment method; it is approved on the next step, after the order is placed. */
export default function CheckoutPaymentMethod() {
  return (
    <div className="ck-pay">
      <span className="ck-radio is-on" aria-hidden="true"><Check size={12} /></span>
      <span className="ck-pay-body">
        <b>PayPal</b>
        <small>You’ll be redirected to PayPal to approve the payment.</small>
      </span>
      <span className="ck-pay-logo" aria-hidden="true"><i>Pay</i><i>Pal</i></span>
    </div>
  );
}

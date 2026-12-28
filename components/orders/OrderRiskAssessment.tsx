import { Fragment } from 'react';
import { ShieldAlert } from 'lucide-react';
import { orderRisk } from '../../lib/admin-orders';
import type { OrderRiskSignal } from '../../types/admin-orders.types';

/** The API's fraud check for an order. Score, codes, points and descriptions are shown as returned. */
export default function OrderRiskAssessment({ score, signals }: { score?: number | null; signals?: OrderRiskSignal[] | null }) {
  const risk = orderRisk(score);
  const list = Array.isArray(signals) ? signals.filter(Boolean) : [];
  return (
    <section className="payment-section order-risk">
      <h4><ShieldAlert size={15} /> Risk Assessment</h4>
      <div className="order-risk-score">
        <span>Risk Score</span>
        {risk ? (
          <>
            <b>{score}</b>
            <span className={`badge ${risk.tone}`}>{risk.label}</span>
          </>
        ) : (
          <>
            <b>—</b>
            <span className="muted">Orders are scored once they are paid.</span>
          </>
        )}
      </div>
      <h5>Risk Signals <span className="payment-count">{list.length}</span></h5>
      {list.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table order-risk-table">
            <thead><tr><th>Code</th><th>Points</th><th>Description</th></tr></thead>
            <tbody>
              {list.map((signal, index) => (
                <tr key={`${signal.code || 'signal'}-${index}`}>
                  <td className="mono">
                    {/* Long codes may wrap after an underscore, not in the middle of a word. */}
                    {(signal.code || '—').split('_').map((part, at) => <Fragment key={at}>{at > 0 && <>_<wbr /></>}{part}</Fragment>)}
                  </td>
                  <td>{signal.points ?? '—'}</td>
                  <td>{signal.description || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="orders-muted-note">{risk ? 'The fraud check found no risk signals.' : 'No risk signals are available for this order.'}</p>}
    </section>
  );
}

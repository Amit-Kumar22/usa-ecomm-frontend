import { formatMoney } from '../../../lib/payments';
import type {
  AdminDashboardBreakdown,
  AdminDashboardProduct,
} from '../../../types/admin-dashboard.types';
import styles from './AdminDashboard.module.css';

function OrdersBreakdown({
  title,
  rows,
}: {
  title: string;
  rows: AdminDashboardBreakdown[];
}) {
  const maxOrders = Math.max(0, ...rows.map((row) => row.orders));

  return (
    <section className={`panel ${styles.reportPanel}`}>
      <div className="panel-head">
        <h3>{title}</h3>
        <span className={styles.chartLegend}><i aria-hidden="true" /> Orders</span>
      </div>
      {rows.length === 0 ? (
        <p className={styles.emptyState}>No order data for this period.</p>
      ) : (
        <ul className={styles.breakdownList} aria-label={title}>
          {rows.map((row) => (
            <li
              className={styles.breakdownRow}
              key={row.key}
              title={`${row.key}: ${row.orders.toLocaleString()} orders; ${formatMoney(row.amount)}`}
            >
              <span className={styles.breakdownLabel}>{row.key}</span>
              <span className={styles.barTrack} aria-hidden="true">
                <span
                  className={styles.barFill}
                  style={{ width: `${maxOrders ? Math.max(0, row.orders) / maxOrders * 100 : 0}%` }}
                />
              </span>
              <strong className={styles.breakdownCount}>{row.orders.toLocaleString()}</strong>
              <span className={styles.breakdownAmount}>{formatMoney(row.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function DashboardOrderReports({
  status,
  state,
}: {
  status: AdminDashboardBreakdown[];
  state: AdminDashboardBreakdown[];
}) {
  return (
    <div className={styles.reportGrid}>
      <OrdersBreakdown title="Orders by status" rows={status} />
      <OrdersBreakdown title="Orders by state" rows={state} />
    </div>
  );
}

export function DashboardTopProducts({ products }: { products: AdminDashboardProduct[] }) {
  return (
    <section className={`panel ${styles.reportPanel}`}>
      <div className="panel-head"><h3>Top selling products</h3></div>
      {products.length === 0 ? (
        <p className={styles.emptyState}>No products sold during this period.</p>
      ) : (
        <div className={`table-wrap ${styles.productTableWrap}`}>
          <table className={`data-table ${styles.productTable}`}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Product ID</th>
                <th>Units sold</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.productId}>
                  <td>{product.name}</td>
                  <td className={styles.productId}>{product.productId}</td>
                  <td>{product.units.toLocaleString()}</td>
                  <td>{formatMoney(product.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

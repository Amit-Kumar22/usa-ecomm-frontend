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
  const totalOrders = rows.reduce((sum, row) => sum + Math.max(0, row.orders), 0);

  return (
    <section className={`panel ${styles.reportPanel}`}>
      <div className={styles.reportHead}>
        <h3>{title}</h3>
        <span className={styles.chartLegend}>
          <i aria-hidden="true" /> {totalOrders.toLocaleString()} order{totalOrders === 1 ? '' : 's'}
        </span>
      </div>
      <div className={styles.reportBody}>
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
      </div>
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
      <div className={styles.reportHead}>
        <h3>Top selling products</h3>
        {products.length > 0 && (
          <span className={styles.chartLegend}>Top {products.length.toLocaleString()}</span>
        )}
      </div>
      {products.length === 0 ? (
        <p className={styles.emptyState}>No products sold during this period.</p>
      ) : (
        <div className={`table-wrap ${styles.productTableWrap}`}>
          <table className={`data-table ${styles.productTable}`}>
            <thead>
              <tr>
                <th className={styles.rank} scope="col">#</th>
                <th scope="col">Product</th>
                <th scope="col">Product ID</th>
                <th className={styles.numeric} scope="col">Units sold</th>
                <th className={styles.numeric} scope="col">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product, index) => (
                <tr key={product.productId}>
                  <td className={styles.rank}>
                    <span className={`${styles.rankBadge} ${index < 3 ? styles.topRank : ''}`}>{index + 1}</span>
                  </td>
                  <td className={styles.productName}>{product.name}</td>
                  <td className={styles.productId}>{product.productId}</td>
                  <td className={styles.numeric}>{product.units.toLocaleString()}</td>
                  <td className={styles.numeric}>{formatMoney(product.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

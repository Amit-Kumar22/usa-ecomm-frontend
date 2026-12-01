'use client';

import Link from 'next/link';
import AdminLayout from '../../../components/admin/AdminLayout';

const metrics = [
  { label: 'Gross sales', value: '₹48,250', note: 'Sample figure', tone: 'green' },
  { label: 'Orders', value: '128', note: 'Sample figure', tone: 'saffron' },
  { label: 'Awaiting fulfillment', value: '12', note: 'Sample figure', tone: '' },
  { label: 'Products', value: '64', note: 'Sample figure', tone: 'green' },
];

const recentOrders = [
  { id: 'BB-1048', customer: 'Customer #1048', status: 'Processing', total: '₹1,249.00', date: 'Today' },
  { id: 'BB-1047', customer: 'Customer #1047', status: 'Delivered', total: '₹875.00', date: 'Today' },
  { id: 'BB-1046', customer: 'Customer #1046', status: 'Pending', total: '₹2,140.00', date: 'Yesterday' },
];

const bestSellers = [
  { name: 'Roasted Makhana', sold: 86, revenue: '₹12,900' },
  { name: 'Mustard Oil', sold: 63, revenue: '₹9,450' },
  { name: 'Basmati Rice', sold: 48, revenue: '₹8,160' },
];

const shortcuts = [
  { href: '/admin/products', label: 'Manage products' },
  { href: '/admin/orders', label: 'View orders' },
  { href: '/admin/inventory', label: 'Check inventory' },
  { href: '/admin/reports', label: 'Open reports' },
];

function DashboardInner() {
  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-sub">Store overview and shortcuts for common admin tasks.</p>

      <div className="panel">
        <div className="panel-head">
          <h3>Dashboard preview</h3>
          <span className="badge saffron">Sample data · not live</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          This preview works without the dashboard API. Figures below are examples, not current store data.
        </p>
      </div>

      <div className="kpi-grid">
        {metrics.map((metric) => (
          <div className="kpi-card" key={metric.label}>
            <div className="kpi-label">{metric.label}</div>
            <div className={`kpi-value ${metric.tone}`}>{metric.value}</div>
            <span className="muted">{metric.note}</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Quick actions</h3></div>
        <div className="panel-actions">
          {shortcuts.map((shortcut) => (
            <Link className="btn ghost small" href={shortcut.href} key={shortcut.href}>
              {shortcut.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Recent orders · sample</h3></div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th><th>Date</th></tr>
            </thead>
            <tbody>
              {recentOrders.map((order) => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{order.customer}</td>
                  <td><span className="badge">{order.status}</span></td>
                  <td>{order.total}</td>
                  <td>{order.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Best-selling products · sample</h3></div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Product</th><th>Units sold</th><th>Revenue</th></tr>
            </thead>
            <tbody>
              {bestSellers.map((product) => (
                <tr key={product.name}>
                  <td>{product.name}</td>
                  <td>{product.sold}</td>
                  <td>{product.revenue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function AdminDashboardPage() {
  return <AdminLayout><DashboardInner /></AdminLayout>;
}

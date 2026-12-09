export type AdminDashboardRange =
  | 'TODAY'
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'CUSTOM';

export interface AdminDashboardMoney {
  amount: string;
  amountMinor: number;
  currency: string;
}

export interface AdminDashboardBreakdown {
  key: string;
  orders: number;
  amount: AdminDashboardMoney;
}

export interface AdminDashboardProduct {
  name: string;
  productId: string;
  units: number;
  revenue: AdminDashboardMoney;
}

export interface AdminDashboardResponse {
  averageOrderValue: AdminDashboardMoney;
  conversion: {
    ratePercent: number;
    paid: number;
    placed: number;
  };
  from: string;
  generatedAt: string;
  netRevenue: AdminDashboardMoney;
  newCustomers: number;
  orders: number;
  ordersByState: AdminDashboardBreakdown[];
  ordersByStatus: AdminDashboardBreakdown[];
  pendingIssueReports: number;
  refunds: AdminDashboardMoney;
  revenue: AdminDashboardMoney;
  stock: {
    lowStock: number;
    nearExpiry: number;
    nearExpiryDays: number;
  };
  timeZone: string;
  to: string;
  topProducts: AdminDashboardProduct[];
}

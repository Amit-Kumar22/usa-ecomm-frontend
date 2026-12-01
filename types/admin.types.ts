export interface AdminKpi {
  label: string;
  value: number | string;
}

export interface AdminOrder {
  id: string | number;
  customerName?: string;
  status?: string;
  total?: number;
  createdAt?: string;
}

export interface AdminCustomer {
  id: string | number;
  email: string;
  fullName?: string;
  phone?: string;
  createdAt?: string;
}

export interface AdminCategory {
  id: string | number;
  name: string;
  image?: string;
  status?: string;
}

export interface AdminSupplier {
  id: string | number;
  name: string;
  email?: string;
  phone?: string;
}
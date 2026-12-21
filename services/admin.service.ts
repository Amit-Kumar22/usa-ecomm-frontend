import { apiFetch } from '../lib/api';

export const adminService = {
  dashboard: (token?: string | null) => apiFetch('/api/v1/admin/dashboard', {}, token ?? undefined),
  products: (token?: string | null) => apiFetch('/api/v1/admin/products', {}, token ?? undefined),
  createProduct: (data: unknown, token?: string | null) => apiFetch('/api/v1/admin/products', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),
  updateProduct: (id: string | number, data: unknown, token?: string | null) => apiFetch(`/api/v1/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),
  deleteProduct: (id: string | number, token?: string | null) => apiFetch(`/api/v1/admin/products/${id}`, { method: 'DELETE' }, token ?? undefined),
  categories: (token?: string | null) => apiFetch('/api/v1/admin/categories', {}, token ?? undefined),
  createCategory: (data: unknown, token?: string | null) => apiFetch('/api/v1/admin/categories', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),
  updateCategory: (id: string | number, data: unknown, token?: string | null) => apiFetch(`/api/v1/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }, token ?? undefined),
  deleteCategory: (id: string | number, token?: string | null) => apiFetch(`/api/v1/admin/categories/${id}`, { method: 'DELETE' }, token ?? undefined),
  inventory: (token?: string | null) => apiFetch('/api/v1/admin/inventory', {}, token ?? undefined),
  adjustStock: (data: unknown, token?: string | null) => apiFetch('/api/v1/admin/inventory/adjust', { method: 'POST', body: JSON.stringify(data) }, token ?? undefined),
  orders: (token?: string | null) => apiFetch('/api/v1/admin/orders', {}, token ?? undefined),
  updateOrderStatus: (id: string | number, status: string, token?: string | null) => apiFetch(`/api/v1/admin/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }, token ?? undefined),
  customers: (token?: string | null) => apiFetch('/api/v1/admin/users?role=CUSTOMER&size=100', {}, token ?? undefined),
  suppliers: (token?: string | null) => apiFetch('/api/v1/admin/suppliers', {}, token ?? undefined),
  reports: (token?: string | null) => apiFetch('/api/v1/admin/reports', {}, token ?? undefined),
};
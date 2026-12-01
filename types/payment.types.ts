import type { Money } from './category.types';

export interface PaymentAttempt {
  failureReason?: string;
  paypalOrderId?: string;
  status?: string;
}

export interface PaymentStatus {
  confirming?: boolean;
  orderId?: string;
  orderNumber?: string;
  orderStatus?: string;
  payable?: boolean;
  payableUntil?: string;
  payment?: PaymentAttempt | null;
  total?: Money;
}

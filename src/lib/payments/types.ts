// Payment Configuration Interface
export interface PaymentConfig {
  mode: 'test' | 'live';
  theme: 'light' | 'dark';
  linkType: 'static' | 'dynamic';
  apiKey: string;
  webhookSecret: string;
}

// Product Interface
export interface PaymentProduct {
  productId: string;
  quantity: number;
  name?: string;
  price?: number;
  description?: string;
}

// Checkout Options Interface
export interface CheckoutOptions {
  products?: PaymentProduct[];
  paymentLink?: string;
  redirectUrl?: string;
  queryParams?: Record<string, string>;
  customerEmail?: string;
}

// Payment Event Interface
export interface PaymentEvent {
  event_type: 'checkout.opened' | 'checkout.closed' | 'checkout.redirect' | 'checkout.error';
  data?: {
    message?: string;
    error?: string;
    paymentId?: string;
  };
}

// Payment Error Types
export enum PaymentErrorType {
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  PAYMENT_DECLINED = 'PAYMENT_DECLINED',
  WEBHOOK_ERROR = 'WEBHOOK_ERROR',
  SDK_ERROR = 'SDK_ERROR'
}

export interface PaymentError {
  type: PaymentErrorType;
  message: string;
  code?: string;
  details?: Record<string, any>;
  timestamp: Date;
}

// Subscription Interfaces
export interface Subscription {
  id: string;
  customerId: string;
  productId: string;
  status: 'active' | 'canceled' | 'past_due' | 'unpaid' | 'trialing' | 'incomplete';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  trialStart?: Date;
  trialEnd?: Date;
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, any>;
}

export interface CreateSubscriptionOptions {
  productId: string;
  customerId?: string;
  customerEmail?: string;
  trialPeriodDays?: number;
  metadata?: Record<string, any>;
  redirectUrl?: string;
}

export interface SubscriptionUpdateOptions {
  cancelAtPeriodEnd?: boolean;
  metadata?: Record<string, any>;
}
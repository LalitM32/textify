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
  event_type: 'checkout.opened' | 'checkout.closed' | 'checkout.redirect' | 'checkout.error' | 'payment.succeeded' | 'subscription.active' | 'subscription.renewed' | 'subscription.cancelled' | 'subscription.expired';
  data?: {
    message?: string;
    error?: string;
    paymentId?: string;
    payment_id?: string;
    customer_id?: string;
    subscription_id?: string;
    product_id?: string;
    amount?: number;
    currency?: string;
    code?: string;
    details?: any;
    metadata?: Record<string, any>;
  };
}

// Checkout Event Interface (from DodoPayments SDK)
export interface CheckoutEvent {
  event_type: 'checkout.opened' | 'checkout.closed' | 'checkout.redirect' | 'checkout.error' | 'payment.succeeded' | 'subscription.active' | 'subscription.renewed' | 'subscription.cancelled' | 'subscription.expired';
  data?: any;
}

// Payment Event Listener Type
export type PaymentEventListener = (event: PaymentEvent) => void | Promise<void>;

// Payment Event Handlers Interface
export interface PaymentEventHandlers {
  onCheckoutOpened: (event: PaymentEvent) => void;
  onCheckoutClosed: (event: PaymentEvent) => void;
  onCheckoutRedirect: (event: PaymentEvent) => void;
  onCheckoutError: (event: PaymentEvent) => void;
  onError: (error: PaymentError) => void;
}

// Payment Error Types
export enum PaymentErrorType {
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  PAYMENT_DECLINED = 'PAYMENT_DECLINED',
  WEBHOOK_ERROR = 'WEBHOOK_ERROR',
  SDK_ERROR = 'SDK_ERROR',
  EVENT_HANDLING_ERROR = 'EVENT_HANDLING_ERROR'
}

export interface PaymentError {
  type: PaymentErrorType | string;
  message: string;
  code?: string;
  details?: Record<string, any>;
  timestamp?: Date;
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
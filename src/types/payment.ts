// Payment-related TypeScript interfaces for Dodo Payments integration

export interface PaymentConfig {
  apiKey: string;
  mode: 'test' | 'live';
  webhookSecret?: string;
}

export interface Customer {
  id?: string;
  email: string;
  name: string;
  phone?: string;
}

export interface BillingAddress {
  street: string;
  city: string;
  state: string;
  zipcode: string;
  country: string;
}

export interface ProductCartItem {
  productId: string;
  quantity: number;
  amount?: number; // For pay-what-you-want products
}

export interface PaymentRequest {
  customer: Customer;
  billing: BillingAddress;
  productCart: ProductCartItem[];
  billingCurrency: string;
  returnUrl?: string;
  metadata?: Record<string, any>;
  discountCode?: string;
  paymentLink?: boolean;
}

export interface PaymentResponse {
  paymentId: string;
  status: PaymentStatus;
  checkoutUrl?: string;
  totalAmount: number;
  currency: string;
  createdAt: string;
}

export type PaymentStatus = 
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'processing'
  | 'requires_customer_action'
  | 'requires_merchant_action'
  | 'requires_payment_method'
  | 'requires_confirmation'
  | 'requires_capture'
  | 'partially_captured'
  | 'partially_captured_and_capturable';

export interface PaymentDetails {
  paymentId: string;
  status: PaymentStatus;
  totalAmount: number;
  currency: string;
  customer: Customer;
  createdAt: string;
  updatedAt?: string;
  metadata?: Record<string, any>;
  paymentMethod?: string;
  paymentMethodType?: string;
}

export interface WebhookEvent {
  id: string;
  type: string;
  data: {
    payment?: PaymentDetails;
    [key: string]: any;
  };
  createdAt: string;
}

export interface PaymentError {
  code: string;
  message: string;
  details?: Record<string, any>;
}
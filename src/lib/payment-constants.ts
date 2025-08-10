/**
 * Payment-related constants for Dodo Payments integration
 */

export const PAYMENT_CONSTANTS = {
  // Supported currencies
  CURRENCIES: {
    USD: 'USD',
    EUR: 'EUR',
    GBP: 'GBP',
    CAD: 'CAD',
    AUD: 'AUD',
    JPY: 'JPY',
    INR: 'INR',
  } as const,

  // Payment method types
  PAYMENT_METHODS: {
    CREDIT: 'credit',
    DEBIT: 'debit',
    UPI_COLLECT: 'upi_collect',
    UPI_INTENT: 'upi_intent',
    APPLE_PAY: 'apple_pay',
    GOOGLE_PAY: 'google_pay',
    PAYPAL: 'paypal',
    BANK_TRANSFER: 'bank_transfer',
  } as const,

  // Payment statuses
  PAYMENT_STATUS: {
    SUCCEEDED: 'succeeded',
    FAILED: 'failed',
    CANCELLED: 'cancelled',
    PROCESSING: 'processing',
    REQUIRES_CUSTOMER_ACTION: 'requires_customer_action',
    REQUIRES_MERCHANT_ACTION: 'requires_merchant_action',
    REQUIRES_PAYMENT_METHOD: 'requires_payment_method',
    REQUIRES_CONFIRMATION: 'requires_confirmation',
    REQUIRES_CAPTURE: 'requires_capture',
    PARTIALLY_CAPTURED: 'partially_captured',
    PARTIALLY_CAPTURED_AND_CAPTURABLE: 'partially_captured_and_capturable',
  } as const,

  // Webhook event types
  WEBHOOK_EVENTS: {
    PAYMENT_SUCCEEDED: 'payment.succeeded',
    PAYMENT_FAILED: 'payment.failed',
    PAYMENT_CANCELLED: 'payment.cancelled',
    PAYMENT_PROCESSING: 'payment.processing',
    PAYMENT_REQUIRES_ACTION: 'payment.requires_action',
  } as const,

  // API endpoints (relative to base URL)
  API_ENDPOINTS: {
    PAYMENTS: '/payments',
    PAYMENT_DETAILS: '/payments/{id}',
    WEBHOOKS: '/webhooks',
  } as const,

  // Default values
  DEFAULTS: {
    CURRENCY: 'USD',
    PAYMENT_LINK: true,
    QUANTITY: 1,
  } as const,

  // Validation limits
  LIMITS: {
    MAX_CART_ITEMS: 100,
    MIN_CART_ITEMS: 1,
    MAX_METADATA_SIZE: 1000, // characters
    MAX_DESCRIPTION_LENGTH: 500,
    MAX_CUSTOMER_NAME_LENGTH: 100,
    MAX_EMAIL_LENGTH: 254,
  } as const,

  // Product configurations
  PRODUCTS: {
    PLUS_SUBSCRIPTION: {
      productId: 'plus_subscription_monthly',
      name: 'Plus Subscription',
      description: 'Upgrade productivity and learning with additional access',
      price: 2000, // $20.00 in cents
      currency: 'USD',
      interval: 'monthly',
      features: [
        '10x as many citations in answers',
        'Access to Perplexity Labs',
        'Unlimited file and photo uploads',
        'Extended access to Perplexity Research',
        'Extended access to Image generation',
        'One subscription for all the latest AI models',
        'Exclusive access to Pro Perks'
      ]
    }
  } as const,
} as const;

// Type exports for better TypeScript support
export type Currency = keyof typeof PAYMENT_CONSTANTS.CURRENCIES;
export type PaymentMethod = typeof PAYMENT_CONSTANTS.PAYMENT_METHODS[keyof typeof PAYMENT_CONSTANTS.PAYMENT_METHODS];
export type PaymentStatusType = typeof PAYMENT_CONSTANTS.PAYMENT_STATUS[keyof typeof PAYMENT_CONSTANTS.PAYMENT_STATUS];
export type WebhookEventType = typeof PAYMENT_CONSTANTS.WEBHOOK_EVENTS[keyof typeof PAYMENT_CONSTANTS.WEBHOOK_EVENTS];
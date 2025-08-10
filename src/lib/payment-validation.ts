import { z } from 'zod';
import { PAYMENT_CONSTANTS } from './payment-constants';

/**
 * Zod schemas for payment data validation
 */

export const CustomerSchema = z.object({
  id: z.string().optional(),
  email: z.string().email('Invalid email format').max(PAYMENT_CONSTANTS.LIMITS.MAX_EMAIL_LENGTH),
  name: z.string().min(1, 'Name is required').max(PAYMENT_CONSTANTS.LIMITS.MAX_CUSTOMER_NAME_LENGTH),
  phone: z.string().optional(),
});

export const BillingAddressSchema = z.object({
  street: z.string().min(1, 'Street address is required'),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  zipcode: z.string().min(1, 'Zip code is required'),
  country: z.string().length(2, 'Country must be a 2-letter ISO code'),
});

export const ProductCartItemSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  amount: z.number().int().positive().optional(),
});

export const PaymentRequestSchema = z.object({
  customer: CustomerSchema,
  billing: BillingAddressSchema,
  productCart: z.array(ProductCartItemSchema)
    .min(PAYMENT_CONSTANTS.LIMITS.MIN_CART_ITEMS, 'At least one product is required')
    .max(PAYMENT_CONSTANTS.LIMITS.MAX_CART_ITEMS, `Maximum ${PAYMENT_CONSTANTS.LIMITS.MAX_CART_ITEMS} products allowed`),
  billingCurrency: z.string().min(3, 'Currency code is required'),
  returnUrl: z.string().url().optional(),
  metadata: z.record(z.any()).optional(),
  discountCode: z.string().optional(),
  paymentLink: z.boolean().optional(),
});

export const PaymentResponseSchema = z.object({
  paymentId: z.string(),
  status: z.enum([
    'succeeded',
    'failed',
    'cancelled',
    'processing',
    'requires_customer_action',
    'requires_merchant_action',
    'requires_payment_method',
    'requires_confirmation',
    'requires_capture',
    'partially_captured',
    'partially_captured_and_capturable',
  ]),
  checkoutUrl: z.string().url().optional(),
  totalAmount: z.number().int().positive(),
  currency: z.string(),
  createdAt: z.string(),
});

/**
 * Validation utility functions
 */
export class PaymentValidator {
  /**
   * Validate customer data
   */
  static validateCustomer(customer: unknown) {
    return CustomerSchema.parse(customer);
  }

  /**
   * Validate billing address
   */
  static validateBillingAddress(address: unknown) {
    return BillingAddressSchema.parse(address);
  }

  /**
   * Validate product cart item
   */
  static validateProductCartItem(item: unknown) {
    return ProductCartItemSchema.parse(item);
  }

  /**
   * Validate complete payment request
   */
  static validatePaymentRequest(request: unknown) {
    return PaymentRequestSchema.parse(request);
  }

  /**
   * Validate payment response
   */
  static validatePaymentResponse(response: unknown) {
    return PaymentResponseSchema.parse(response);
  }

  /**
   * Check if email is valid
   */
  static isValidEmail(email: string): boolean {
    try {
      z.string().email().parse(email);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if currency code is valid (basic check)
   */
  static isValidCurrency(currency: string): boolean {
    return currency.length === 3 && /^[A-Z]{3}$/.test(currency);
  }

  /**
   * Check if country code is valid (ISO 3166-1 alpha-2)
   */
  static isValidCountryCode(country: string): boolean {
    return country.length === 2 && /^[A-Z]{2}$/.test(country);
  }

  /**
   * Sanitize metadata to prevent XSS and limit size
   */
  static sanitizeMetadata(metadata: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};
    const jsonString = JSON.stringify(metadata);
    
    if (jsonString.length > PAYMENT_CONSTANTS.LIMITS.MAX_METADATA_SIZE) {
      throw new Error(`Metadata size exceeds ${PAYMENT_CONSTANTS.LIMITS.MAX_METADATA_SIZE} characters`);
    }

    for (const [key, value] of Object.entries(metadata)) {
      // Basic sanitization - remove potentially dangerous content
      if (typeof value === 'string') {
        sanitized[key] = value.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }
}
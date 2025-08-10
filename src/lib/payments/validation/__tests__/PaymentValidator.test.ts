import { describe, it, expect, beforeEach } from 'vitest';
import { PaymentValidator } from '../PaymentValidator';
import type { PaymentConfig, CheckoutOptions, PaymentProduct } from '../../types';

describe('PaymentValidator', () => {
  let validator: PaymentValidator;

  beforeEach(() => {
    validator = PaymentValidator.getInstance();
  });

  describe('validatePaymentConfig', () => {
    it('should validate valid payment configuration', () => {
      const config: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(config);

      if (!result.isValid) {
        console.log('Validation errors:', result.errors);
      }

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject configuration with missing API key', () => {
      const config: PaymentConfig = {
        apiKey: '',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('MISSING_API_KEY');
    });

    it('should reject configuration with invalid mode', () => {
      const config: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'invalid' as any,
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'INVALID_MODE')).toBe(true);
    });

    it('should reject test mode with live API key', () => {
      const config: PaymentConfig = {
        apiKey: 'live_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'INVALID_TEST_API_KEY')).toBe(true);
    });

    it('should reject configuration with short webhook secret', () => {
      const config: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'short'
      };

      const result = validator.validatePaymentConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'WEBHOOK_SECRET_TOO_SHORT')).toBe(true);
    });
  });

  describe('validateCheckoutOptions', () => {
    it('should validate valid checkout options with products', () => {
      const options: CheckoutOptions = {
        products: [
          {
            productId: 'prod_123',
            quantity: 2,
            name: 'Test Product',
            price: 1000
          }
        ],
        customerEmail: 'test@example.com',
        redirectUrl: 'https://example.com/success'
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate valid checkout options with payment link', () => {
      const options: CheckoutOptions = {
        paymentLink: 'https://checkout.dodopayments.com/pay/link_123',
        customerEmail: 'test@example.com'
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject options without products or payment link', () => {
      const options: CheckoutOptions = {
        customerEmail: 'test@example.com'
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'MISSING_REQUIRED_FIELD')).toBe(true);
    });

    it('should reject options with invalid email', () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        customerEmail: 'invalid-email'
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'INVALID_EMAIL_FORMAT')).toBe(true);
    });

    it('should reject options with invalid product quantity', () => {
      const options: CheckoutOptions = {
        products: [
          {
            productId: 'prod_123',
            quantity: 0
          }
        ]
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'INVALID_QUANTITY_VALUE')).toBe(true);
    });

    it('should reject options with missing product ID', () => {
      const options: CheckoutOptions = {
        products: [
          {
            productId: '',
            quantity: 1
          }
        ]
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'MISSING_PRODUCT_ID')).toBe(true);
    });

    it('should reject options with too many products', () => {
      const products: PaymentProduct[] = [];
      for (let i = 0; i < 101; i++) {
        products.push({
          productId: `prod_${i}`,
          quantity: 1
        });
      }

      const options: CheckoutOptions = { products };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'TOO_MANY_PRODUCTS')).toBe(true);
    });

    it('should reject options with invalid URL', () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        redirectUrl: 'not-a-valid-url'
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'INVALID_URL_FORMAT')).toBe(true);
    });

    it('should reject options with localhost URL', () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        redirectUrl: 'http://localhost:3000/success'
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'LOCALHOST_URL_NOT_ALLOWED')).toBe(true);
    });
  });

  describe('security validation', () => {
    it('should detect XSS attempts in customer email', () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        customerEmail: 'test@example.com<script>alert("xss")</script>'
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'POTENTIAL_XSS_DETECTED')).toBe(true);
    });

    it('should detect SQL injection attempts in query parameters', () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        queryParams: {
          'user': "admin'; DROP TABLE users; --"
        }
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'POTENTIAL_SQL_INJECTION_DETECTED')).toBe(true);
    });

    it('should sanitize and reject malicious characters in API key', () => {
      const config: PaymentConfig = {
        apiKey: 'test_1234567890<script>alert("xss")</script>',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'INVALID_API_KEY_FORMAT')).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('should handle empty products array', () => {
      const options: CheckoutOptions = {
        products: []
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'EMPTY_PRODUCTS_ARRAY')).toBe(true);
    });

    it('should handle non-integer quantities', () => {
      const options: CheckoutOptions = {
        products: [
          {
            productId: 'prod_123',
            quantity: 1.5
          }
        ]
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'QUANTITY_NOT_INTEGER')).toBe(true);
    });

    it('should handle very long email addresses', () => {
      const longEmail = 'a'.repeat(250) + '@example.com';
      const options: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        customerEmail: longEmail
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'EMAIL_TOO_LONG')).toBe(true);
    });

    it('should handle suspicious email patterns', () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        customerEmail: 'test..test@example.com' // Double dots
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'SUSPICIOUS_EMAIL_PATTERN')).toBe(true);
    });
  });
});
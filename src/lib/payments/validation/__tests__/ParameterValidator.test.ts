import { describe, it, expect, beforeEach } from 'vitest';
import { ParameterValidator } from '../ParameterValidator';
import type { PaymentProduct, CheckoutOptions, PaymentConfig } from '../../types';

describe('ParameterValidator', () => {
  let validator: ParameterValidator;

  beforeEach(() => {
    validator = ParameterValidator.getInstance();
  });

  describe('validatePaymentProduct', () => {
    it('should validate a valid payment product', () => {
      const validProduct: PaymentProduct = {
        productId: 'prod_123',
        quantity: 2,
        name: 'Test Product',
        description: 'A test product',
        price: 29.99
      };

      const result = validator.validatePaymentProduct(validProduct);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject product with missing required fields', () => {
      const invalidProduct = {
        quantity: 2
      } as PaymentProduct;

      const result = validator.validatePaymentProduct(invalidProduct);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'MISSING_REQUIRED_FIELD')).toBe(true);
    });

    it('should reject product with invalid product ID format', () => {
      const invalidProduct: PaymentProduct = {
        productId: 'invalid product id with spaces!',
        quantity: 1
      };

      const result = validator.validatePaymentProduct(invalidProduct);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field.includes('productId'))).toBe(true);
    });

    it('should reject product with invalid quantity', () => {
      const invalidProduct: PaymentProduct = {
        productId: 'prod_123',
        quantity: -1
      };

      const result = validator.validatePaymentProduct(invalidProduct);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field.includes('quantity'))).toBe(true);
    });

    it('should reject product with non-integer quantity', () => {
      const invalidProduct: PaymentProduct = {
        productId: 'prod_123',
        quantity: 2.5
      };

      const result = validator.validatePaymentProduct(invalidProduct);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.message.includes('whole number'))).toBe(true);
    });

    it('should reject product with excessive quantity', () => {
      const invalidProduct: PaymentProduct = {
        productId: 'prod_123',
        quantity: 50000
      };

      const result = validator.validatePaymentProduct(invalidProduct);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'VALUE_TOO_LARGE')).toBe(true);
    });

    it('should validate optional fields when provided', () => {
      const productWithLongName: PaymentProduct = {
        productId: 'prod_123',
        quantity: 1,
        name: 'a'.repeat(300), // Exceeds max length
        description: 'Valid description'
      };

      const result = validator.validatePaymentProduct(productWithLongName);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field.includes('name'))).toBe(true);
    });

    it('should handle sanitization warnings', () => {
      const productWithMaliciousData: PaymentProduct = {
        productId: 'prod_123',
        quantity: 1,
        name: '<script>alert("xss")</script>Product Name',
        description: 'Description with \'; DROP TABLE products; --'
      };

      const result = validator.validatePaymentProduct(productWithMaliciousData);

      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.sanitizedData).toBeDefined();
      expect(result.sanitizedData!.name).not.toContain('<script>');
    });
  });

  describe('validateCheckoutOptions', () => {
    it('should validate valid checkout options with products', () => {
      const validOptions: CheckoutOptions = {
        products: [{
          productId: 'prod_123',
          quantity: 1
        }],
        customerEmail: 'test@example.com',
        redirectUrl: 'https://example.com/success'
      };

      const result = validator.validateCheckoutOptions(validOptions);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate valid checkout options with payment link', () => {
      const validOptions: CheckoutOptions = {
        paymentLink: 'https://checkout.dodopayments.com/pay/link_123',
        customerEmail: 'test@example.com'
      };

      const result = validator.validateCheckoutOptions(validOptions);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject options without products or payment link', () => {
      const invalidOptions: CheckoutOptions = {
        customerEmail: 'test@example.com'
      };

      const result = validator.validateCheckoutOptions(invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'MISSING_REQUIRED_FIELD')).toBe(true);
    });

    it('should validate email format', () => {
      const invalidOptions: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        customerEmail: 'invalid-email'
      };

      const result = validator.validateCheckoutOptions(invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'INVALID_EMAIL_FORMAT')).toBe(true);
    });

    it('should validate URL format', () => {
      const invalidOptions: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        redirectUrl: 'not-a-valid-url'
      };

      const result = validator.validateCheckoutOptions(invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'INVALID_URL_FORMAT')).toBe(true);
    });

    it('should validate query parameters', () => {
      const invalidOptions: CheckoutOptions = {
        products: [{ productId: 'prod_123', quantity: 1 }],
        queryParams: {
          'invalid key with spaces': 'value',
          'valid_key': 'a'.repeat(600) // Too long
        }
      };

      const result = validator.validateCheckoutOptions(invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'INVALID_QUERY_PARAM_KEY')).toBe(true);
      expect(result.errors.some(e => e.code === 'QUERY_PARAM_VALUE_TOO_LONG')).toBe(true);
    });

    it('should reject too many products', () => {
      const products = Array.from({ length: 101 }, (_, i) => ({
        productId: `prod_${i}`,
        quantity: 1
      }));

      const invalidOptions: CheckoutOptions = { products };

      const result = validator.validateCheckoutOptions(invalidOptions);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.message.includes('Maximum 100 products'))).toBe(true);
    });

    it('should handle sanitization of malicious input', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'prod_123',
          quantity: 1,
          name: '<script>alert("xss")</script>Malicious Product'
        }],
        customerEmail: 'test@example.com<script>alert("xss")</script>',
        queryParams: {
          'param': '\'; DROP TABLE users; --'
        }
      };

      const result = validator.validateCheckoutOptions(maliciousOptions);

      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.sanitizedData).toBeDefined();
    });
  });

  describe('validatePaymentConfig', () => {
    it('should validate valid payment configuration', () => {
      const validConfig: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(validConfig);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject config with missing API key', () => {
      const invalidConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      } as PaymentConfig;

      const result = validator.validatePaymentConfig(invalidConfig);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'MISSING_REQUIRED_FIELD')).toBe(true);
    });

    it('should reject config with invalid mode', () => {
      const invalidConfig: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'invalid' as any,
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(invalidConfig);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'INVALID_VALUE')).toBe(true);
    });

    it('should reject test key in live mode', () => {
      const invalidConfig: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'live',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(invalidConfig);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'TEST_KEY_IN_LIVE_MODE')).toBe(true);
    });

    it('should warn about live key in test mode', () => {
      const configWithWarning: PaymentConfig = {
        apiKey: 'live_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(configWithWarning);

      expect(result.warnings?.some(w => w.code === 'LIVE_KEY_IN_TEST_MODE')).toBe(true);
    });

    it('should reject short webhook secret', () => {
      const invalidConfig: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'short'
      };

      const result = validator.validatePaymentConfig(invalidConfig);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'VALUE_TOO_SHORT')).toBe(true);
    });

    it('should warn about weak webhook secret', () => {
      const configWithWeakSecret: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'weak_secret_123456' // Less than 32 chars
      };

      const result = validator.validatePaymentConfig(configWithWeakSecret);

      expect(result.warnings?.some(w => w.code === 'WEAK_WEBHOOK_SECRET')).toBe(true);
    });
  });

  describe('validateWebhookPayload', () => {
    it('should validate valid webhook payload', () => {
      const validPayload = {
        type: 'payment.succeeded',
        data: {
          id: 'pay_123',
          status: 'succeeded',
          amount: 2999,
          currency: 'USD'
        }
      };

      const result = validator.validateWebhookPayload(validPayload);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject non-object payload', () => {
      const invalidPayload = 'not an object';

      const result = validator.validateWebhookPayload(invalidPayload);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'INVALID_PAYLOAD_TYPE')).toBe(true);
    });

    it('should reject payload missing required fields', () => {
      const invalidPayload = {
        type: 'payment.succeeded'
        // Missing data field
      };

      const result = validator.validateWebhookPayload(invalidPayload);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'MISSING_REQUIRED_FIELD')).toBe(true);
    });

    it('should reject payload with invalid event type', () => {
      const invalidPayload = {
        type: 'invalid.event.type',
        data: {
          id: 'pay_123'
        }
      };

      const result = validator.validateWebhookPayload(invalidPayload);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'INVALID_EVENT_TYPE')).toBe(true);
    });

    it('should reject payload with invalid data type', () => {
      const invalidPayload = {
        type: 'payment.succeeded',
        data: 'not an object'
      };

      const result = validator.validateWebhookPayload(invalidPayload);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'INVALID_DATA_TYPE')).toBe(true);
    });

    it('should reject payload missing data ID', () => {
      const invalidPayload = {
        type: 'payment.succeeded',
        data: {
          status: 'succeeded'
          // Missing id field
        }
      };

      const result = validator.validateWebhookPayload(invalidPayload);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.code === 'MISSING_DATA_ID')).toBe(true);
    });

    it('should handle sanitization of malicious webhook data', () => {
      const maliciousPayload = {
        type: 'payment.succeeded',
        data: {
          id: 'pay_123',
          description: '<script>alert("xss")</script>Malicious description',
          metadata: {
            user_input: '\'; DROP TABLE payments; --'
          }
        }
      };

      const result = validator.validateWebhookPayload(maliciousPayload);

      expect(result.warnings?.some(w => w.code === 'DATA_SANITIZATION_WARNING')).toBe(true);
    });
  });

  describe('Security Edge Cases', () => {
    it('should handle deeply nested malicious objects', () => {
      const deepMaliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'prod_123',
          quantity: 1,
          name: '<script>alert("deep xss")</script>Product'
        }],
        queryParams: {
          'level1': JSON.stringify({
            level2: {
              level3: '<script>alert("nested xss")</script>'
            }
          })
        }
      };

      const result = validator.validateCheckoutOptions(deepMaliciousOptions);

      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.sanitizedData).toBeDefined();
    });

    it('should handle extremely large input arrays', () => {
      const largeProductArray = Array.from({ length: 1000 }, (_, i) => ({
        productId: `prod_${i}`,
        quantity: 1,
        name: `Product ${i} with <script>alert("xss")</script>`
      }));

      const options: CheckoutOptions = {
        products: largeProductArray
      };

      const result = validator.validateCheckoutOptions(options);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.message.includes('Maximum 100 products'))).toBe(true);
    });

    it('should handle mixed encoding attacks', () => {
      const encodedAttack = {
        products: [{
          productId: 'prod_123',
          quantity: 1,
          name: '%3Cscript%3Ealert%28%22encoded%20xss%22%29%3C%2Fscript%3E'
        }]
      };

      const result = validator.validateCheckoutOptions(encodedAttack);

      expect(result.sanitizedData).toBeDefined();
    });
  });

  describe('Performance and Memory', () => {
    it('should handle validation of large valid datasets efficiently', () => {
      const largeValidOptions: CheckoutOptions = {
        products: Array.from({ length: 50 }, (_, i) => ({
          productId: `prod_${i}`,
          quantity: Math.floor(Math.random() * 10) + 1,
          name: `Product ${i}`,
          description: `Description for product ${i}`,
          price: Math.floor(Math.random() * 10000) / 100
        })),
        queryParams: Object.fromEntries(
          Array.from({ length: 20 }, (_, i) => [`param_${i}`, `value_${i}`])
        )
      };

      const startTime = Date.now();
      const result = validator.validateCheckoutOptions(largeValidOptions);
      const endTime = Date.now();

      expect(result.isValid).toBe(true);
      expect(endTime - startTime).toBeLessThan(1000); // Should complete within 1 second
    });
  });
});
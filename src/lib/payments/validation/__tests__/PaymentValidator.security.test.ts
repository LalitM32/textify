import { describe, it, expect, beforeEach } from 'vitest';
import { PaymentValidator } from '../PaymentValidator';
import { InputSanitizer } from '../InputSanitizer';
import { SecurityManager } from '../../security/SecurityManager';
import type { PaymentConfig, CheckoutOptions, PaymentProduct } from '../../types';

describe('PaymentValidator - Security Tests', () => {
  let validator: PaymentValidator;
  let sanitizer: InputSanitizer;
  let securityManager: SecurityManager;

  beforeEach(() => {
    validator = PaymentValidator.getInstance();
    sanitizer = InputSanitizer.getInstance();
    securityManager = SecurityManager.getInstance();
  });

  describe('XSS Protection', () => {
    it('should detect and prevent XSS in product names', () => {
      const maliciousProduct: PaymentProduct = {
        productId: 'test-product',
        quantity: 1,
        name: '<script>alert("xss")</script>Malicious Product',
        description: 'javascript:alert("xss")'
      };

      const result = validator.validateCheckoutOptions({ products: [maliciousProduct] });
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'POTENTIAL_XSS_DETECTED'
      )).toBe(true);
    });

    it('should detect XSS in customer email', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        customerEmail: 'test@example.com<script>alert("xss")</script>'
      };

      const result = validator.validateCheckoutOptions(maliciousOptions);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'POTENTIAL_XSS_DETECTED'
      )).toBe(true);
    });

    it('should detect XSS in redirect URLs', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        redirectUrl: 'javascript:alert("xss")'
      };

      const result = validator.validateCheckoutOptions(maliciousOptions);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'POTENTIAL_XSS_DETECTED'
      )).toBe(true);
    });

    it('should detect XSS in query parameters', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        queryParams: {
          'callback': '<script>alert("xss")</script>',
          'redirect': 'javascript:void(0)'
        }
      };

      const result = validator.validateCheckoutOptions(maliciousOptions);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'POTENTIAL_XSS_DETECTED'
      )).toBe(true);
    });
  });

  describe('SQL Injection Protection', () => {
    it('should detect SQL injection in query parameters', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        queryParams: {
          'filter': "'; DROP TABLE users; --",
          'search': '1 OR 1=1'
        }
      };

      const result = validator.validateCheckoutOptions(maliciousOptions);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'POTENTIAL_SQL_INJECTION_DETECTED'
      )).toBe(true);
    });

    it('should detect SQL injection patterns in product descriptions', () => {
      const maliciousProduct: PaymentProduct = {
        productId: 'test-product',
        quantity: 1,
        description: "Product'; DELETE FROM products WHERE id=1; --"
      };

      const result = validator.validateCheckoutOptions({ products: [maliciousProduct] });
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'POTENTIAL_SQL_INJECTION_DETECTED'
      )).toBe(true);
    });
  });

  describe('Input Sanitization', () => {
    it('should sanitize malicious HTML in product data', () => {
      const maliciousInput = '<img src="x" onerror="alert(1)">Product Name';
      const result = sanitizer.sanitizeString(maliciousInput);
      
      expect(result.wasModified).toBe(true);
      expect(result.sanitized).not.toContain('<img');
      expect(result.sanitized).not.toContain('onerror');
      expect(result.warnings).toContain('HTML characters were escaped');
    });

    it('should remove script tags from input', () => {
      const maliciousInput = 'Normal text<script>alert("hack")</script>more text';
      const result = sanitizer.sanitizeString(maliciousInput);
      
      expect(result.wasModified).toBe(true);
      expect(result.sanitized).not.toContain('<script>');
      expect(result.sanitized).not.toContain('alert');
      expect(result.removedPatterns.length).toBeGreaterThan(0);
    });

    it('should sanitize null bytes and control characters', () => {
      const maliciousInput = 'test\x00\x01\x02string';
      const result = sanitizer.sanitizeString(maliciousInput);
      
      expect(result.wasModified).toBe(true);
      expect(result.sanitized).toBe('teststring');
    });

    it('should truncate overly long inputs', () => {
      const longInput = 'a'.repeat(2000);
      const result = sanitizer.sanitizeString(longInput);
      
      expect(result.wasModified).toBe(true);
      expect(result.sanitized.length).toBeLessThanOrEqual(1000);
      expect(result.warnings).toContain('Input was truncated to 1000 characters');
    });
  });

  describe('API Key Security Validation', () => {
    it('should reject weak API keys', () => {
      const weakConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_123456',
        webhookSecret: 'weak_secret'
      };

      const result = validator.validatePaymentConfig(weakConfig);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'API_KEY_TOO_SHORT' || error.code === 'SUSPICIOUS_API_KEY_FORMAT'
      )).toBe(true);
    });

    it('should detect test keys in live mode', () => {
      const invalidConfig: PaymentConfig = {
        mode: 'live',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(invalidConfig);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'INVALID_LIVE_API_KEY'
      )).toBe(true);
    });

    it('should detect live keys in test mode', () => {
      const invalidConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'live_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(invalidConfig);
      
      expect(result.warnings?.some(warning => 
        warning.code === 'POTENTIAL_LIVE_KEY_IN_TEST'
      )).toBe(true);
    });

    it('should validate API key format and length', () => {
      const shortKeyConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_123',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = validator.validatePaymentConfig(shortKeyConfig);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'API_KEY_TOO_SHORT'
      )).toBe(true);
    });

    it('should accept valid Dodo Payments API keys', () => {
      const validConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'eKe3se10T_N_Fm3E.eXuiurOn9FzVny2ZJEOQ2HyTy7L7eKWNBYGNXJ1XJJsrtxkq',
        webhookSecret: 'whsec_T9c3VGInq64BjXFWDOBw0I6rAAAAAAAA'
      };

      const result = validator.validatePaymentConfig(validConfig);
      
      expect(result.isValid).toBe(true);
      expect(result.errors.length).toBe(0);
    });
  });

  describe('Webhook Secret Security', () => {
    it('should reject short webhook secrets', () => {
      const weakConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'short'
      };

      const result = validator.validatePaymentConfig(weakConfig);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'WEBHOOK_SECRET_TOO_SHORT'
      )).toBe(true);
    });

    it('should validate webhook secret strength', () => {
      const securityAudit = securityManager.auditSecurity({
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: '1234567890123456' // Weak but long enough
      });

      expect(securityAudit.issues.some(issue => 
        issue.code === 'LOW_ENTROPY_WEBHOOK_SECRET'
      )).toBe(true);
    });
  });

  describe('Parameter Validation Security', () => {
    it('should validate product ID format for security', () => {
      const maliciousProduct: PaymentProduct = {
        productId: '../../../etc/passwd',
        quantity: 1
      };

      const result = validator.validateCheckoutOptions({ products: [maliciousProduct] });
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'INVALID_PRODUCT_ID_FORMAT'
      )).toBe(true);
    });

    it('should validate quantity bounds to prevent overflow', () => {
      const maliciousProduct: PaymentProduct = {
        productId: 'test-product',
        quantity: Number.MAX_SAFE_INTEGER + 1
      };

      const result = validator.validateCheckoutOptions({ products: [maliciousProduct] });
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'QUANTITY_TOO_HIGH'
      )).toBe(true);
    });

    it('should validate email format against injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        customerEmail: 'test@example.com"; DROP TABLE users; --'
      };

      const result = validator.validateCheckoutOptions(maliciousOptions);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'INVALID_EMAIL_FORMAT' || error.code === 'POTENTIAL_SQL_INJECTION_DETECTED'
      )).toBe(true);
    });

    it('should prevent directory traversal in URLs', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        redirectUrl: 'https://example.com/../../../admin/delete'
      };

      const result = validator.validateCheckoutOptions(maliciousOptions);
      
      // Should still be valid URL but we log the suspicious pattern
      expect(result.warnings?.some(warning => 
        warning.message.includes('suspicious')
      )).toBe(true);
    });
  });

  describe('Rate Limiting and Access Control', () => {
    it('should implement rate limiting for validation requests', () => {
      const identifier = 'test-client-123';
      
      // First request should be allowed
      const firstCheck = securityManager.checkRateLimit(identifier);
      expect(firstCheck.allowed).toBe(true);
      
      // Simulate many requests
      for (let i = 0; i < 60; i++) {
        securityManager.checkRateLimit(identifier);
      }
      
      // Should be rate limited now
      const limitedCheck = securityManager.checkRateLimit(identifier);
      expect(limitedCheck.allowed).toBe(false);
      expect(limitedCheck.resetTime).toBeDefined();
    });

    it('should validate allowed origins', () => {
      securityManager.updateSecurityConfig({
        allowedOrigins: ['https://example.com', '*.trusted.com']
      });

      expect(securityManager.validateOrigin('https://example.com')).toBe(true);
      expect(securityManager.validateOrigin('https://app.trusted.com')).toBe(true);
      expect(securityManager.validateOrigin('https://malicious.com')).toBe(false);
    });

    it('should block malicious IP ranges', () => {
      securityManager.updateSecurityConfig({
        blockedIpRanges: ['192.168.1.0/24', '10.0.0.100']
      });

      expect(securityManager.isIpBlocked('192.168.1.50')).toBe(true);
      expect(securityManager.isIpBlocked('10.0.0.100')).toBe(true);
      expect(securityManager.isIpBlocked('8.8.8.8')).toBe(false);
    });
  });

  describe('Data Sanitization for Logging', () => {
    it('should sanitize sensitive data in logs', () => {
      const sensitiveData = {
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef',
        customerEmail: 'test@example.com',
        productId: 'product-123'
      };

      const sanitized = securityManager.sanitizeForLogging(sensitiveData);
      
      expect(sanitized.apiKey).toMatch(/test\*\*\*cdef/);
      expect(sanitized.webhookSecret).toMatch(/webh\*\*\*cdef/);
      expect(sanitized.customerEmail).toBe('test@example.com'); // Not sensitive
      expect(sanitized.productId).toBe('product-123'); // Not sensitive
    });

    it('should handle nested objects in sanitization', () => {
      const nestedData = {
        config: {
          apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
          webhookSecret: 'webhook_secret_1234567890abcdef'
        },
        metadata: {
          userId: '12345',
          token: 'secret_token_abcdef123456'
        }
      };

      const sanitized = securityManager.sanitizeForLogging(nestedData);
      
      expect(sanitized.config.apiKey).toMatch(/test\*\*\*cdef/);
      expect(sanitized.config.webhookSecret).toMatch(/webh\*\*\*cdef/);
      expect(sanitized.metadata.token).toBe('***');
      expect(sanitized.metadata.userId).toBe('12345'); // Not sensitive
    });
  });

  describe('Security Audit Comprehensive Tests', () => {
    it('should perform comprehensive security audit', () => {
      const config: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef1234567890abcdef'
      };

      const audit = securityManager.auditSecurity(config);
      
      expect(audit.score).toBeGreaterThan(0);
      expect(audit.score).toBeLessThanOrEqual(100);
      expect(audit.passed).toBeDefined();
      expect(Array.isArray(audit.issues)).toBe(true);
      expect(Array.isArray(audit.recommendations)).toBe(true);
    });

    it('should fail audit for critical security issues', () => {
      const insecureConfig: PaymentConfig = {
        mode: 'live',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_weak_key', // Wrong prefix for live mode
        webhookSecret: 'weak' // Too short
      };

      const audit = securityManager.auditSecurity(insecureConfig);
      
      expect(audit.passed).toBe(false);
      expect(audit.score).toBeLessThan(70);
      expect(audit.issues.some(issue => issue.severity === 'critical')).toBe(true);
    });

    it('should provide security recommendations', () => {
      const weakConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_1234567890123456', // Weak but valid format
        webhookSecret: '1234567890123456' // Weak entropy
      };

      const audit = securityManager.auditSecurity(weakConfig);
      
      expect(audit.recommendations.length).toBeGreaterThan(0);
      expect(audit.recommendations.some(rec => 
        rec.category === 'configuration'
      )).toBe(true);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle null and undefined inputs safely', () => {
      expect(() => {
        validator.validateCheckoutOptions(null as any);
      }).not.toThrow();

      expect(() => {
        validator.validatePaymentConfig(undefined as any);
      }).not.toThrow();
    });

    it('should handle malformed objects gracefully', () => {
      const malformedOptions = {
        products: 'not-an-array',
        customerEmail: 123,
        queryParams: 'not-an-object'
      } as any;

      const result = validator.validateCheckoutOptions(malformedOptions);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle circular references in sanitization', () => {
      const circularObj: any = { name: 'test' };
      circularObj.self = circularObj;

      expect(() => {
        securityManager.sanitizeForLogging(circularObj);
      }).not.toThrow();
    });

    it('should handle extremely large inputs', () => {
      const largeProduct: PaymentProduct = {
        productId: 'a'.repeat(10000),
        quantity: 1,
        description: 'b'.repeat(50000)
      };

      const result = validator.validateCheckoutOptions({ products: [largeProduct] });
      
      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => 
        error.code === 'PRODUCT_ID_TOO_LONG' || error.code === 'VALUE_TOO_LONG'
      )).toBe(true);
    });
  });
});
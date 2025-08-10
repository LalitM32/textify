import { describe, it, expect, beforeEach } from 'vitest';
import { InputSanitizer } from '../InputSanitizer';
import type { PaymentProduct, CheckoutOptions } from '../../types';

describe('InputSanitizer', () => {
  let sanitizer: InputSanitizer;

  beforeEach(() => {
    sanitizer = InputSanitizer.getInstance();
  });

  describe('sanitizeString', () => {
    it('should sanitize basic XSS attempts', () => {
      const maliciousInput = '<script>alert("xss")</script>Hello World';
      const result = sanitizer.sanitizeString(maliciousInput);

      expect(result.sanitized).not.toContain('<script>');
      expect(result.wasModified).toBe(true);
      expect(result.warnings).toContain('Potential XSS patterns detected and removed');
    });

    it('should sanitize SQL injection attempts', () => {
      const maliciousInput = "'; DROP TABLE users; --";
      const result = sanitizer.sanitizeString(maliciousInput);

      expect(result.sanitized).not.toContain('DROP TABLE');
      expect(result.wasModified).toBe(true);
      expect(result.warnings).toContain('Potential SQL injection patterns detected and removed');
    });

    it('should escape HTML characters', () => {
      const input = '<div>Hello & "World"</div>';
      const result = sanitizer.sanitizeString(input);

      expect(result.sanitized).toContain('&lt;div&gt;');
      expect(result.sanitized).toContain('&amp;');
      expect(result.sanitized).toContain('&quot;');
      expect(result.wasModified).toBe(true);
    });

    it('should remove null bytes and control characters', () => {
      const input = 'Hello\x00World\x01Test\x7F';
      const result = sanitizer.sanitizeString(input);

      expect(result.sanitized).toBe('HelloWorldTest');
      expect(result.wasModified).toBe(true);
    });

    it('should truncate overly long strings', () => {
      const longInput = 'a'.repeat(2000);
      const result = sanitizer.sanitizeString(longInput);

      expect(result.sanitized.length).toBe(1000); // Default max length
      expect(result.wasModified).toBe(true);
      expect(result.warnings).toContain('Input was truncated to 1000 characters');
    });

    it('should handle non-string input gracefully', () => {
      const result = sanitizer.sanitizeString(123 as any);

      expect(result.sanitized).toBe('');
      expect(result.wasModified).toBe(true);
      expect(result.warnings).toContain('Input was not a string and was converted to empty string');
    });

    it('should not modify clean input', () => {
      const cleanInput = 'Hello World 123';
      const result = sanitizer.sanitizeString(cleanInput);

      expect(result.sanitized).toBe(cleanInput);
      expect(result.wasModified).toBe(false);
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('sanitizePaymentProduct', () => {
    it('should sanitize malicious product data', () => {
      const maliciousProduct: PaymentProduct = {
        productId: '<script>alert("xss")</script>prod_123',
        quantity: 1,
        name: 'Product <img src=x onerror=alert(1)>',
        description: 'Description with SQL injection \'; DROP TABLE products; --'
      };

      const result = sanitizer.sanitizePaymentProduct(maliciousProduct);

      expect(result.sanitized.productId).not.toContain('<script>');
      expect(result.sanitized.name).not.toContain('<img');
      expect(result.sanitized.description).not.toContain('DROP TABLE');
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should handle invalid quantity values', () => {
      const product: PaymentProduct = {
        productId: 'prod_123',
        quantity: -5,
        price: -100
      };

      const result = sanitizer.sanitizePaymentProduct(product);

      expect(result.sanitized.quantity).toBe(1); // Should be corrected to 1
      expect(result.sanitized.price).toBeUndefined(); // Invalid price should be removed
      expect(result.warnings).toContain('Product quantity was invalid and set to 1');
      expect(result.warnings).toContain('Product price was invalid and removed');
    });

    it('should preserve valid product data', () => {
      const validProduct: PaymentProduct = {
        productId: 'prod_123',
        quantity: 2,
        name: 'Valid Product Name',
        description: 'Valid product description',
        price: 29.99
      };

      const result = sanitizer.sanitizePaymentProduct(validProduct);

      expect(result.sanitized).toEqual(validProduct);
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('sanitizeCheckoutOptions', () => {
    it('should sanitize malicious checkout options', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: '<script>alert("xss")</script>prod_123',
          quantity: 1
        }],
        customerEmail: 'test@example.com<script>alert("xss")</script>',
        redirectUrl: 'https://example.com?param=<script>alert("xss")</script>',
        queryParams: {
          'malicious<script>': 'value with \'; DROP TABLE users; --'
        }
      };

      const result = sanitizer.sanitizeCheckoutOptions(maliciousOptions);

      expect(result.sanitized.products![0].productId).not.toContain('<script>');
      expect(result.sanitized.customerEmail).not.toContain('<script>');
      expect(result.sanitized.redirectUrl).not.toContain('<script>');
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should handle empty or undefined values gracefully', () => {
      const options: CheckoutOptions = {
        products: [],
        customerEmail: '',
        redirectUrl: undefined,
        queryParams: {}
      };

      const result = sanitizer.sanitizeCheckoutOptions(options);

      expect(result.sanitized.products).toEqual([]);
      expect(result.sanitized.customerEmail).toBe('');
      expect(result.sanitized.redirectUrl).toBeUndefined();
      expect(result.sanitized.queryParams).toEqual({});
    });
  });

  describe('XSS Protection', () => {
    const xssPayloads = [
      '<script>alert("xss")</script>',
      'javascript:alert("xss")',
      '<img src=x onerror=alert(1)>',
      '<iframe src="javascript:alert(1)"></iframe>',
      '<object data="javascript:alert(1)">',
      '<embed src="javascript:alert(1)">',
      '<link rel="stylesheet" href="javascript:alert(1)">',
      '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
      'on load=alert(1)',
      'expression(alert(1))',
      'vbscript:msgbox("xss")',
      'data:text/html,<script>alert(1)</script>'
    ];

    xssPayloads.forEach(payload => {
      it(`should sanitize XSS payload: ${payload.substring(0, 30)}...`, () => {
        const result = sanitizer.sanitizeString(payload);
        
        expect(result.wasModified).toBe(true);
        expect(result.sanitized).not.toContain('script');
        expect(result.sanitized).not.toContain('javascript:');
        expect(result.sanitized).not.toContain('onerror');
      });
    });
  });

  describe('SQL Injection Protection', () => {
    const sqlPayloads = [
      "'; DROP TABLE users; --",
      "' OR '1'='1",
      "' UNION SELECT * FROM users --",
      "'; INSERT INTO users VALUES ('hacker', 'password'); --",
      "' AND 1=1 --",
      "admin'--",
      "admin'/*",
      "' OR 1=1#",
      "' WAITFOR DELAY '00:00:10' --",
      "'; EXEC xp_cmdshell('dir'); --"
    ];

    sqlPayloads.forEach(payload => {
      it(`should sanitize SQL injection payload: ${payload}`, () => {
        const result = sanitizer.sanitizeString(payload);
        
        expect(result.wasModified).toBe(true);
        expect(result.sanitized.toLowerCase()).not.toContain('drop table');
        expect(result.sanitized.toLowerCase()).not.toContain('union select');
        expect(result.sanitized).not.toContain('--');
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle extremely long malicious input', () => {
      const longMaliciousInput = '<script>alert("xss")</script>'.repeat(1000);
      const result = sanitizer.sanitizeString(longMaliciousInput);

      expect(result.sanitized.length).toBeLessThanOrEqual(1000);
      expect(result.sanitized).not.toContain('<script>');
      expect(result.wasModified).toBe(true);
    });

    it('should handle mixed attack vectors', () => {
      const mixedAttack = '<script>alert("xss")</script>\'; DROP TABLE users; --<img src=x onerror=alert(1)>';
      const result = sanitizer.sanitizeString(mixedAttack);

      expect(result.sanitized).not.toContain('<script>');
      expect(result.sanitized).not.toContain('DROP TABLE');
      expect(result.sanitized).not.toContain('<img');
      expect(result.wasModified).toBe(true);
    });

    it('should handle Unicode and special characters safely', () => {
      const unicodeInput = 'Hello 世界 🌍 café naïve résumé';
      const result = sanitizer.sanitizeString(unicodeInput);

      // Should preserve valid Unicode characters
      expect(result.sanitized).toContain('世界');
      expect(result.sanitized).toContain('🌍');
      expect(result.sanitized).toContain('café');
    });
  });

  describe('Configuration', () => {
    it('should respect custom sanitization options', () => {
      const customSanitizer = InputSanitizer.getInstance({
        maxStringLength: 50,
        enableXssProtection: false
      });

      const longInput = 'a'.repeat(100);
      const result = customSanitizer.sanitizeString(longInput);

      expect(result.sanitized.length).toBe(50);
    });

    it('should allow updating options', () => {
      sanitizer.updateOptions({ maxStringLength: 100 });
      const options = sanitizer.getOptions();

      expect(options.maxStringLength).toBe(100);
    });

    it('should reset to defaults', () => {
      sanitizer.updateOptions({ maxStringLength: 100 });
      sanitizer.resetToDefaults();
      const options = sanitizer.getOptions();

      expect(options.maxStringLength).toBe(1000); // Default value
    });
  });
});
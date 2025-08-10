import { describe, it, expect, beforeEach } from 'vitest';
import { SecurityValidator } from '../SecurityValidator';
import type { PaymentConfig, CheckoutOptions, PaymentProduct } from '../../types';

describe('SecurityValidator', () => {
  let securityValidator: SecurityValidator;

  beforeEach(() => {
    securityValidator = SecurityValidator.getInstance();
  });

  describe('Payment Configuration Security', () => {
    it('should detect weak API keys', () => {
      const weakConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_123456',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = securityValidator.validatePaymentConfigSecurity(weakConfig);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.length).toBeGreaterThan(0);
      expect(result.vulnerabilities.some(v => v.type === 'code_injection' && v.field === 'apiKey')).toBe(true);
      expect(result.vulnerabilities.some(v => v.severity === 'critical')).toBe(true);
    });

    it('should detect test key in live mode', () => {
      const invalidConfig: PaymentConfig = {
        mode: 'live',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = securityValidator.validatePaymentConfigSecurity(invalidConfig);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'code_injection' && v.severity === 'critical'
      )).toBe(true);
    });

    it('should detect weak webhook secrets', () => {
      const weakConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'weak'
      };

      const result = securityValidator.validatePaymentConfigSecurity(weakConfig);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.field === 'webhookSecret' && v.severity === 'high'
      )).toBe(true);
    });

    it('should provide security recommendations', () => {
      const config: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: '1234567890123456' // Short but valid
      };

      const result = securityValidator.validatePaymentConfigSecurity(config);

      expect(result.recommendations).toHaveLength(1);
      expect(result.recommendations[0].category).toBe('configuration');
      expect(result.recommendations[0].priority).toBe('high');
    });

    it('should calculate security scores correctly', () => {
      const secureConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef1234567890abcdef'
      };

      const result = securityValidator.validatePaymentConfigSecurity(secureConfig);

      expect(result.securityScore).toBeGreaterThan(80);
      expect(result.isSecure).toBe(true);
    });
  });

  describe('XSS Detection', () => {
    it('should detect script tag XSS in product names', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: '<script>alert("xss")</script>Product Name'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'xss' && v.severity === 'high'
      )).toBe(true);
    });

    it('should detect JavaScript protocol XSS', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        redirectUrl: 'javascript:alert("xss")'
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'xss' && v.field === 'redirectUrl'
      )).toBe(true);
    });

    it('should detect event handler XSS', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          description: '<img src="x" onerror="alert(1)">'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'xss'
      )).toBe(true);
    });

    it('should detect encoded XSS attempts', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: '&lt;script&gt;alert("xss")&lt;/script&gt;'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'xss'
      )).toBe(true);
    });

    it('should detect iframe injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          description: '<iframe src="javascript:alert(1)"></iframe>'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'xss'
      )).toBe(true);
    });
  });

  describe('SQL Injection Detection', () => {
    it('should detect UNION-based SQL injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        queryParams: {
          'filter': "'; UNION SELECT * FROM users; --"
        }
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'sql_injection' && v.severity === 'high'
      )).toBe(true);
    });

    it('should detect boolean-based SQL injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          description: "Product' OR 1=1 --"
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'sql_injection'
      )).toBe(true);
    });

    it('should detect time-based SQL injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        queryParams: {
          'search': 'test; WAITFOR DELAY "00:00:05"; --'
        }
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'sql_injection'
      )).toBe(true);
    });

    it('should detect stored procedure injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: 'Product; EXEC xp_cmdshell("dir"); --'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'sql_injection'
      )).toBe(true);
    });
  });

  describe('Path Traversal Detection', () => {
    it('should detect directory traversal attempts', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: '../../../etc/passwd',
          quantity: 1
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.vulnerabilities.some(v => 
        v.type === 'path_traversal' && v.severity === 'medium'
      )).toBe(true);
    });

    it('should detect URL-encoded path traversal', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        redirectUrl: 'https://example.com/..%2f..%2f..%2fetc%2fpasswd'
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.vulnerabilities.some(v => 
        v.type === 'path_traversal'
      )).toBe(true);
    });

    it('should detect Windows path traversal', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          description: '..\\..\\..\\windows\\system32\\config\\sam'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.vulnerabilities.some(v => 
        v.type === 'path_traversal'
      )).toBe(true);
    });
  });

  describe('Code Injection Detection', () => {
    it('should detect eval() injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: 'eval("alert(1)")'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'code_injection' && v.severity === 'critical'
      )).toBe(true);
    });

    it('should detect template literal injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          description: '`${alert(1)}`'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'code_injection'
      )).toBe(true);
    });

    it('should detect Node.js specific injections', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: 'require("child_process").exec("rm -rf /")'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'code_injection'
      )).toBe(true);
    });

    it('should detect prototype pollution attempts', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          description: '__proto__.polluted = true'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.isSecure).toBe(false);
      expect(result.vulnerabilities.some(v => 
        v.type === 'code_injection'
      )).toBe(true);
    });
  });

  describe('Header Injection Detection', () => {
    it('should detect CRLF injection in email', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        customerEmail: 'test@example.com\r\nBcc: attacker@evil.com'
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.vulnerabilities.some(v => 
        v.type === 'header_injection' && v.severity === 'medium'
      )).toBe(true);
    });

    it('should detect URL-encoded CRLF injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        redirectUrl: 'https://example.com/redirect?url=test%0d%0aSet-Cookie: evil=true'
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.vulnerabilities.some(v => 
        v.type === 'header_injection'
      )).toBe(true);
    });
  });

  describe('LDAP Injection Detection', () => {
    it('should detect LDAP filter injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: 'admin*)(|(password=*))'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.vulnerabilities.some(v => 
        v.type === 'ldap_injection' && v.severity === 'medium'
      )).toBe(true);
    });

    it('should detect LDAP boolean injection', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{ productId: 'test', quantity: 1 }],
        queryParams: {
          'filter': 'user)(&(password=*))'
        }
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.vulnerabilities.some(v => 
        v.type === 'ldap_injection'
      )).toBe(true);
    });
  });

  describe('Input Sanitization', () => {
    it('should sanitize malicious input and provide clean data', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: '<script>alert("xss")</script>Clean Product Name',
          description: 'Product description with SQL injection: \'; DROP TABLE products; --'
        }],
        customerEmail: 'test@example.com<script>alert(1)</script>',
        queryParams: {
          'callback': 'javascript:alert(1)',
          'filter': '1 OR 1=1'
        }
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      expect(result.sanitizedData).toBeDefined();
      expect(result.sanitizedData!.products![0].name).not.toContain('<script>');
      expect(result.sanitizedData!.products![0].description).not.toContain('DROP TABLE');
      expect(result.sanitizedData!.customerEmail).not.toContain('<script>');
      expect(result.sanitizedData!.queryParams!.callback).not.toContain('javascript:');
    });

    it('should provide sanitization recommendations', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: '<script>alert("test")</script>Bold Product'
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);

      // Should have XSS vulnerabilities which trigger sanitization recommendations
      expect(result.vulnerabilities.some(v => v.type === 'xss')).toBe(true);
      expect(result.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('Quantity Validation', () => {
    it('should detect integer overflow in quantity', () => {
      const maliciousProduct: PaymentProduct = {
        productId: 'test-product',
        quantity: Number.MAX_SAFE_INTEGER + 1
      };

      const result = securityValidator.validateCheckoutOptionsSecurity({ 
        products: [maliciousProduct] 
      });

      expect(result.vulnerabilities.some(v => 
        v.type === 'code_injection' && v.field.includes('quantity')
      )).toBe(true);
    });

    it('should detect negative quantities', () => {
      const maliciousProduct: PaymentProduct = {
        productId: 'test-product',
        quantity: -1
      };

      const result = securityValidator.validateCheckoutOptionsSecurity({ 
        products: [maliciousProduct] 
      });

      expect(result.vulnerabilities.some(v => 
        v.field.includes('quantity')
      )).toBe(true);
    });
  });

  describe('Security Report Generation', () => {
    it('should generate comprehensive security report', () => {
      const config: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const options: CheckoutOptions = {
        products: [{
          productId: 'test-product',
          quantity: 1,
          name: 'Clean Product Name'
        }],
        customerEmail: 'test@example.com'
      };

      const report = securityValidator.generateSecurityReport(config, options);

      expect(report.overallScore).toBeGreaterThan(0);
      expect(report.overallScore).toBeLessThanOrEqual(100);
      expect(report.isSecure).toBeDefined();
      expect(report.configSecurity).toBeDefined();
      expect(report.optionsSecurity).toBeDefined();
      expect(report.summary).toContain('Security Score:');
    });

    it('should handle config-only security report', () => {
      const config: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const report = securityValidator.generateSecurityReport(config);

      expect(report.overallScore).toBe(report.configSecurity.securityScore);
      expect(report.optionsSecurity).toBeUndefined();
      expect(report.summary).toContain('Security Score:');
    });

    it('should report insecure configurations', () => {
      const insecureConfig: PaymentConfig = {
        mode: 'live',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_weak_key',
        webhookSecret: 'weak'
      };

      const report = securityValidator.generateSecurityReport(insecureConfig);

      expect(report.isSecure).toBe(false);
      expect(report.overallScore).toBeLessThan(50);
      expect(report.summary).toContain('vulnerabilities detected');
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle empty strings gracefully', () => {
      const options: CheckoutOptions = {
        products: [{
          productId: '',
          quantity: 1,
          name: '',
          description: ''
        }],
        customerEmail: '',
        redirectUrl: ''
      };

      expect(() => {
        securityValidator.validateCheckoutOptionsSecurity(options);
      }).not.toThrow();
    });

    it('should handle null and undefined values', () => {
      const options: CheckoutOptions = {
        products: [{
          productId: 'test',
          quantity: 1,
          name: undefined,
          description: undefined
        }],
        customerEmail: undefined,
        redirectUrl: undefined
      };

      expect(() => {
        securityValidator.validateCheckoutOptionsSecurity(options);
      }).not.toThrow();
    });

    it('should handle very long inputs', () => {
      const longString = 'a'.repeat(10000);
      const options: CheckoutOptions = {
        products: [{
          productId: 'test',
          quantity: 1,
          name: longString,
          description: longString
        }]
      };

      const result = securityValidator.validateCheckoutOptionsSecurity(options);
      
      expect(result.sanitizedData).toBeDefined();
      expect(result.sanitizedData!.products![0].name!.length).toBeLessThanOrEqual(1000);
    });

    it('should handle special Unicode characters', () => {
      const unicodeOptions: CheckoutOptions = {
        products: [{
          productId: 'test-产品-🛒',
          quantity: 1,
          name: 'Product with émojis 🎉 and àccénts'
        }]
      };

      expect(() => {
        securityValidator.validateCheckoutOptionsSecurity(unicodeOptions);
      }).not.toThrow();
    });
  });
});
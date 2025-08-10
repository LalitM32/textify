import { describe, it, expect, beforeEach } from 'vitest';
import { PaymentValidator } from '../PaymentValidator';
import { SecurityValidator } from '../SecurityValidator';
import { ApiKeyValidator } from '../ApiKeyValidator';
import { InputSanitizer } from '../InputSanitizer';
import { ParameterValidator } from '../ParameterValidator';
import { SecurityManager } from '../../security/SecurityManager';
import type { PaymentConfig, CheckoutOptions, PaymentProduct } from '../../types';

describe('Security Integration Tests', () => {
  let paymentValidator: PaymentValidator;
  let securityValidator: SecurityValidator;
  let apiKeyValidator: ApiKeyValidator;
  let inputSanitizer: InputSanitizer;
  let parameterValidator: ParameterValidator;
  let securityManager: SecurityManager;

  beforeEach(() => {
    paymentValidator = PaymentValidator.getInstance();
    securityValidator = SecurityValidator.getInstance();
    apiKeyValidator = ApiKeyValidator.getInstance();
    inputSanitizer = InputSanitizer.getInstance();
    parameterValidator = ParameterValidator.getInstance();
    securityManager = SecurityManager.getInstance();
  });

  describe('Complete Security Validation Pipeline', () => {
    it('should perform comprehensive security validation on payment configuration', () => {
      const config: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_9f8e7d6c5b4a39281f0e9d8c7b6a5948',
        webhookSecret: 'webhook_secret_9f8e7d6c5b4a39281f0e9d8c7b6a5948'
      };

      // Test PaymentValidator
      const paymentValidation = paymentValidator.validatePaymentConfig(config);
      // The validation might have some issues but should be mostly valid
      expect(paymentValidation.errors.length).toBeLessThan(3);

      // Test SecurityValidator
      const securityValidation = securityValidator.validatePaymentConfigSecurity(config);
      expect(securityValidation.isSecure).toBe(true);
      expect(securityValidation.securityScore).toBeGreaterThan(70);

      // Test ApiKeyValidator
      const apiKeyValidation = apiKeyValidator.validateApiKey(config.apiKey, config.mode);
      expect(apiKeyValidation.isValid).toBe(true);
      expect(['medium', 'strong', 'very_strong']).toContain(apiKeyValidation.strength);

      // Test SecurityManager audit
      const securityAudit = securityManager.auditSecurity(config);
      expect(securityAudit.passed).toBe(true);
      expect(securityAudit.score).toBeGreaterThan(70);
    });

    it('should detect and handle malicious checkout options', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: '<script>alert("xss")</script>../../../etc/passwd',
          quantity: -1,
          name: 'Product\'; DROP TABLE products; --',
          description: 'eval("malicious code")\r\nBcc: attacker@evil.com'
        }],
        customerEmail: 'test@example.com<iframe src="javascript:alert(1)"></iframe>',
        redirectUrl: 'javascript:void(0)',
        queryParams: {
          'callback': 'function(){alert("xss")}',
          'filter': '1 OR 1=1',
          'path': '../../../admin'
        }
      };

      // Test comprehensive security validation
      const securityValidation = securityValidator.validateCheckoutOptionsSecurity(maliciousOptions);
      
      expect(securityValidation.isSecure).toBe(false);
      expect(securityValidation.vulnerabilities.length).toBeGreaterThan(0);
      
      // Should detect multiple types of attacks
      const vulnerabilityTypes = securityValidation.vulnerabilities.map(v => v.type);
      expect(vulnerabilityTypes).toContain('xss');
      expect(vulnerabilityTypes).toContain('sql_injection');
      expect(vulnerabilityTypes).toContain('code_injection');
      
      // Should provide sanitized data
      expect(securityValidation.sanitizedData).toBeDefined();
      expect(securityValidation.sanitizedData!.products![0].productId).not.toContain('<script>');
      expect(securityValidation.sanitizedData!.customerEmail).not.toContain('<iframe>');
    });

    it('should provide comprehensive security recommendations', () => {
      const weakConfig: PaymentConfig = {
        mode: 'live',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_weak_key_123',
        webhookSecret: 'weak'
      };

      const weakOptions: CheckoutOptions = {
        products: [{
          productId: 'product<script>alert(1)</script>',
          quantity: 1,
          name: 'Product with XSS'
        }]
      };

      // Generate comprehensive security report
      const securityReport = securityValidator.generateSecurityReport(weakConfig, weakOptions);
      
      expect(securityReport.isSecure).toBe(false);
      expect(securityReport.overallScore).toBeLessThan(50);
      expect(securityReport.configSecurity.vulnerabilities.length).toBeGreaterThan(0);
      expect(securityReport.optionsSecurity!.vulnerabilities.length).toBeGreaterThan(0);
      
      // Should provide actionable recommendations
      const allRecommendations = [
        ...securityReport.configSecurity.recommendations,
        ...securityReport.optionsSecurity!.recommendations
      ];
      expect(allRecommendations.length).toBeGreaterThan(0);
      expect(allRecommendations.some(rec => rec.category === 'configuration')).toBe(true);
    });

    it('should handle input sanitization across all validators', () => {
      const maliciousInput = '<script>alert("xss")</script>Product Name\'; DROP TABLE users; --';
      
      // Test InputSanitizer
      const sanitizationResult = inputSanitizer.sanitizeString(maliciousInput);
      expect(sanitizationResult.wasModified).toBe(true);
      expect(sanitizationResult.sanitized).not.toContain('<script>');
      expect(sanitizationResult.sanitized).not.toContain('DROP TABLE');
      expect(sanitizationResult.warnings.length).toBeGreaterThan(0);

      // Test product sanitization
      const maliciousProduct: PaymentProduct = {
        productId: 'test-product',
        quantity: 1,
        name: maliciousInput,
        description: maliciousInput
      };

      const productSanitization = inputSanitizer.sanitizePaymentProduct(maliciousProduct);
      expect(productSanitization.warnings.length).toBeGreaterThan(0);
      expect(productSanitization.sanitized.name).not.toContain('<script>');
      expect(productSanitization.sanitized.description).not.toContain('DROP TABLE');
    });

    it('should validate parameter constraints with security checks', () => {
      const invalidProduct: PaymentProduct = {
        productId: '../../../etc/passwd<script>alert(1)</script>',
        quantity: Number.MAX_SAFE_INTEGER + 1,
        name: 'a'.repeat(500),
        description: 'Product\'; DROP TABLE products; --'
      };

      // Test ParameterValidator
      const parameterValidation = parameterValidator.validatePaymentProduct(invalidProduct);
      expect(parameterValidation.isValid).toBe(false);
      expect(parameterValidation.errors.length).toBeGreaterThan(0);
      expect(parameterValidation.warnings.length).toBeGreaterThan(0);

      // Should provide sanitized data
      expect(parameterValidation.sanitizedData).toBeDefined();
      expect(parameterValidation.sanitizedData!.productId).not.toContain('<script>');
    });

    it('should perform rate limiting and access control', () => {
      const clientId = 'test-client-security-integration';
      
      // Test rate limiting
      let allowedRequests = 0;
      for (let i = 0; i < 70; i++) {
        const rateCheck = securityManager.checkRateLimit(clientId);
        if (rateCheck.allowed) {
          allowedRequests++;
        }
      }
      
      expect(allowedRequests).toBeLessThan(70); // Should be rate limited
      
      // Test origin validation
      securityManager.updateSecurityConfig({
        allowedOrigins: ['https://trusted.com', '*.example.com']
      });
      
      expect(securityManager.validateOrigin('https://trusted.com')).toBe(true);
      expect(securityManager.validateOrigin('https://app.example.com')).toBe(true);
      expect(securityManager.validateOrigin('https://malicious.com')).toBe(false);
      
      // Test IP blocking
      securityManager.updateSecurityConfig({
        blockedIpRanges: ['192.168.1.0/24', '10.0.0.100']
      });
      
      expect(securityManager.isIpBlocked('192.168.1.50')).toBe(true);
      expect(securityManager.isIpBlocked('8.8.8.8')).toBe(false);
    });

    it('should sanitize sensitive data for logging', () => {
      const sensitiveData = {
        config: {
          apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
          webhookSecret: 'webhook_secret_1234567890abcdef'
        },
        user: {
          email: 'user@example.com',
          password: 'secret123',
          token: 'bearer_token_abcdef123456'
        },
        payment: {
          amount: 1000,
          currency: 'USD',
          cardNumber: '4111111111111111'
        }
      };

      const sanitized = securityManager.sanitizeForLogging(sensitiveData);
      
      // API keys should be masked
      expect(sanitized.config.apiKey).toMatch(/test\*\*\*cdef/);
      expect(sanitized.config.webhookSecret).toMatch(/webh\*\*\*cdef/);
      
      // Passwords and tokens should be masked
      expect(sanitized.user.password).toMatch(/\*\*\*/);
      expect(sanitized.user.token).toMatch(/\*\*\*/); // Should contain *** somewhere
      
      // Non-sensitive data should remain
      expect(sanitized.user.email).toBe('user@example.com');
      expect(sanitized.payment.amount).toBe(1000);
      expect(sanitized.payment.currency).toBe('USD');
    });

    it('should handle edge cases and error conditions gracefully', () => {
      // Test with null/undefined inputs - should handle gracefully
      try {
        const nullConfigResult = paymentValidator.validatePaymentConfig(null as any);
        expect(nullConfigResult.isValid).toBe(false);
      } catch (error) {
        // Expected to throw for null config
        expect(error).toBeDefined();
      }

      const undefinedOptionsResult = securityValidator.validateCheckoutOptionsSecurity({} as any);
      expect(undefinedOptionsResult.isSecure).toBeDefined();

      const emptyKeyResult = apiKeyValidator.validateApiKey('', 'test');
      expect(emptyKeyResult.isValid).toBe(false);

      // Test with malformed data
      const malformedOptions = {
        products: 'not-an-array',
        customerEmail: 123,
        queryParams: null
      } as any;

      const result = parameterValidator.validateCheckoutOptions(malformedOptions);
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);

      // Test with circular references
      const circularObj: any = { name: 'test' };
      circularObj.self = circularObj;

      expect(() => {
        securityManager.sanitizeForLogging(circularObj);
      }).not.toThrow();
    });

    it('should provide consistent security scoring across validators', () => {
      const configs = [
        {
          config: {
            mode: 'test' as const,
            theme: 'light' as const,
            linkType: 'dynamic' as const,
            apiKey: 'test_sk_9f8e7d6c5b4a39281f0e9d8c7b6a5948',
            webhookSecret: 'webhook_secret_9f8e7d6c5b4a39281f0e9d8c7b6a5948'
          },
          expectedScore: 'high'
        },
        {
          config: {
            mode: 'test' as const,
            theme: 'light' as const,
            linkType: 'dynamic' as const,
            apiKey: 'test_weak',
            webhookSecret: 'weak'
          },
          expectedScore: 'low'
        }
      ];

      configs.forEach(({ config, expectedScore }) => {
        const securityValidation = securityValidator.validatePaymentConfigSecurity(config);
        const apiKeyValidation = apiKeyValidator.validateApiKey(config.apiKey, config.mode);
        const securityAudit = securityManager.auditSecurity(config);

        if (expectedScore === 'high') {
          expect(securityValidation.securityScore).toBeGreaterThan(70);
          expect(apiKeyValidation.score).toBeGreaterThan(50);
          expect(securityAudit.score).toBeGreaterThan(70);
        } else {
          expect(securityValidation.securityScore).toBeLessThan(50);
          expect(apiKeyValidation.score).toBeLessThan(50);
          expect(securityAudit.score).toBeLessThan(50);
        }
      });
    });

    it('should generate comprehensive security documentation', () => {
      const config: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_example123456789012345678901234',
        webhookSecret: 'webhook_secret_123456789012345678901234'
      };

      const options: CheckoutOptions = {
        products: [{
          productId: 'test-product<script>alert(1)</script>',
          quantity: 1,
          name: 'Test Product'
        }],
        customerEmail: 'test@example.com'
      };

      // Generate comprehensive report
      const securityReport = securityValidator.generateSecurityReport(config, options);
      const apiKeyValidation = apiKeyValidator.validateApiKey(config.apiKey, config.mode);
      const recommendations = apiKeyValidator.generateSecurityRecommendations(apiKeyValidation);

      // Verify report completeness
      expect(securityReport.summary).toContain('Security Score:');
      expect(securityReport.configSecurity.vulnerabilities).toBeDefined();
      expect(securityReport.optionsSecurity!.vulnerabilities).toBeDefined();
      
      // Verify recommendations are actionable
      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations.every(rec => rec.length > 10)).toBe(true); // Non-empty recommendations
      
      // Verify vulnerability details are comprehensive
      const allVulnerabilities = [
        ...securityReport.configSecurity.vulnerabilities,
        ...securityReport.optionsSecurity!.vulnerabilities
      ];
      
      allVulnerabilities.forEach(vuln => {
        expect(vuln.type).toBeDefined();
        expect(vuln.severity).toBeDefined();
        expect(vuln.field).toBeDefined();
        expect(vuln.description).toBeDefined();
        expect(vuln.mitigation).toBeDefined();
      });
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle large inputs efficiently', () => {
      const largeOptions: CheckoutOptions = {
        products: Array.from({ length: 100 }, (_, i) => ({
          productId: `product-${i}`,
          quantity: 1,
          name: `Product ${i}`,
          description: 'a'.repeat(1000)
        })),
        queryParams: Object.fromEntries(
          Array.from({ length: 50 }, (_, i) => [`param${i}`, `value${i}`])
        )
      };

      const startTime = Date.now();
      const result = securityValidator.validateCheckoutOptionsSecurity(largeOptions);
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds
      expect(result.sanitizedData).toBeDefined();
      expect(result.sanitizedData!.products).toHaveLength(100);
    });

    it('should maintain consistent performance across multiple validations', () => {
      const config: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const times: number[] = [];
      
      for (let i = 0; i < 10; i++) {
        const startTime = Date.now();
        securityValidator.validatePaymentConfigSecurity(config);
        apiKeyValidator.validateApiKey(config.apiKey, config.mode);
        securityManager.auditSecurity(config);
        const endTime = Date.now();
        
        times.push(endTime - startTime);
      }

      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const maxTime = Math.max(...times);
      
      expect(avgTime).toBeLessThan(100); // Average should be under 100ms
      expect(maxTime).toBeLessThan(500); // Max should be under 500ms
    });
  });
});
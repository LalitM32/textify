import { describe, it, expect, beforeEach } from 'vitest';
import { SecurityManager, auditPaymentSecurity, validateApiKeySecurity } from '../SecurityManager';
import type { PaymentConfig } from '../../types';

describe('SecurityManager', () => {
  let securityManager: SecurityManager;

  beforeEach(() => {
    securityManager = SecurityManager.getInstance();
  });

  describe('auditSecurity', () => {
    it('should pass audit for secure configuration', () => {
      const config: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = securityManager.auditSecurity(config);

      expect(result.passed).toBe(true);
      expect(result.score).toBeGreaterThan(70);
      expect(result.issues.filter(issue => issue.severity === 'critical')).toHaveLength(0);
    });

    it('should fail audit for insecure configuration', () => {
      const config: PaymentConfig = {
        apiKey: 'test_123', // Too short
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'short' // Too short
      };

      const result = securityManager.auditSecurity(config);

      expect(result.passed).toBe(false);
      expect(result.score).toBeLessThan(70);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it('should detect critical security issues', () => {
      const config: PaymentConfig = {
        apiKey: 'test_key_in_production', // Test key pattern
        mode: 'live', // But in live mode
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = securityManager.auditSecurity(config);

      expect(result.passed).toBe(false);
      expect(result.issues.some(issue => issue.severity === 'critical')).toBe(true);
    });
  });

  describe('validateApiKeySecurity', () => {
    it('should validate strong API key', () => {
      const result = securityManager.validateApiKeySecurity(
        'test_1234567890abcdef1234567890abcdef',
        'test'
      );

      if (!result.isValid) {
        console.log('API key validation issues:', result.issues);
        console.log('API key strength:', result.strength);
      }

      expect(result.isValid).toBe(true);
      expect(result.strength).toBe('strong');
      expect(result.issues).toHaveLength(0);
    });

    it('should reject weak API key', () => {
      const result = securityManager.validateApiKeySecurity(
        'test_123456',
        'test'
      );

      expect(result.isValid).toBe(false);
      expect(result.strength).toBe('medium');
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it('should detect mode mismatch', () => {
      const result = securityManager.validateApiKeySecurity(
        'live_1234567890abcdef1234567890abcdef',
        'test'
      );

      expect(result.isValid).toBe(false);
      expect(result.issues.some(issue => issue.includes('Test mode should use test API key'))).toBe(true);
    });

    it('should detect default/example keys', () => {
      const result = securityManager.validateApiKeySecurity(
        'test_example123456789',
        'test'
      );

      expect(result.isValid).toBe(false);
      expect(result.issues.some(issue => issue.includes('default or example key'))).toBe(true);
    });

    it('should detect repeated characters', () => {
      const result = securityManager.validateApiKeySecurity(
        'test_1111111111111111111111111111',
        'test'
      );

      expect(result.isValid).toBe(false);
      expect(result.issues.some(issue => issue.includes('repeated character patterns'))).toBe(true);
    });

    it('should detect low character diversity', () => {
      const result = securityManager.validateApiKeySecurity(
        'test_1111111111111111111111111112',
        'test'
      );

      expect(result.isValid).toBe(false);
      expect(result.issues.some(issue => issue.includes('character diversity'))).toBe(true);
    });
  });

  describe('checkRateLimit', () => {
    it('should allow requests within rate limit', () => {
      const result = securityManager.checkRateLimit('user123');

      expect(result.allowed).toBe(true);
      expect(result.resetTime).toBeUndefined();
    });

    it('should block requests exceeding rate limit', () => {
      // Make many requests to exceed limit
      for (let i = 0; i < 61; i++) {
        securityManager.checkRateLimit('user123');
      }

      const result = securityManager.checkRateLimit('user123');

      expect(result.allowed).toBe(false);
      expect(result.resetTime).toBeDefined();
    });
  });

  describe('validateOrigin', () => {
    it('should allow any origin when no restrictions', () => {
      const result = securityManager.validateOrigin('https://example.com');

      expect(result).toBe(true);
    });

    it('should validate against allowed origins', () => {
      securityManager.updateSecurityConfig({
        allowedOrigins: ['https://example.com', 'https://test.com']
      });

      expect(securityManager.validateOrigin('https://example.com')).toBe(true);
      expect(securityManager.validateOrigin('https://test.com')).toBe(true);
      expect(securityManager.validateOrigin('https://malicious.com')).toBe(false);
    });

    it('should handle wildcard origins', () => {
      securityManager.updateSecurityConfig({
        allowedOrigins: ['*.example.com']
      });

      expect(securityManager.validateOrigin('https://sub.example.com')).toBe(true);
      expect(securityManager.validateOrigin('https://api.example.com')).toBe(true);
      expect(securityManager.validateOrigin('https://example.com')).toBe(true);
      expect(securityManager.validateOrigin('https://malicious.com')).toBe(false);
    });
  });

  describe('isIpBlocked', () => {
    it('should not block IPs when no restrictions', () => {
      const result = securityManager.isIpBlocked('192.168.1.1');

      expect(result).toBe(false);
    });

    it('should block IPs in blocked ranges', () => {
      securityManager.updateSecurityConfig({
        blockedIpRanges: ['192.168.1.0/24', '10.0.0.1']
      });

      expect(securityManager.isIpBlocked('192.168.1.100')).toBe(true);
      expect(securityManager.isIpBlocked('10.0.0.1')).toBe(true);
      expect(securityManager.isIpBlocked('8.8.8.8')).toBe(false);
    });
  });

  describe('sanitizeForLogging', () => {
    it('should sanitize sensitive fields', () => {
      const data = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        webhookSecret: 'webhook_secret_1234567890abcdef',
        normalField: 'normal_value',
        nested: {
          password: 'secret_password',
          publicData: 'public_value'
        }
      };

      const sanitized = securityManager.sanitizeForLogging(data);

      expect(sanitized.apiKey).toBe('test***cdef');
      expect(sanitized.webhookSecret).toBe('webh***cdef');
      expect(sanitized.normalField).toBe('normal_value');
      expect(sanitized.nested.password).toBe('secr***word');
      expect(sanitized.nested.publicData).toBe('public_value');
    });

    it('should handle arrays', () => {
      const data = {
        items: [
          { apiKey: 'test_1234567890abcdef', value: 'normal' },
          { token: 'secret_token_123', value: 'normal2' }
        ]
      };

      const sanitized = securityManager.sanitizeForLogging(data);

      expect(sanitized.items[0].apiKey).toBe('test***cdef');
      expect(sanitized.items[0].value).toBe('normal');
      expect(sanitized.items[1].token).toBe('secr***_123');
      expect(sanitized.items[1].value).toBe('normal2');
    });

    it('should handle null and primitive values', () => {
      expect(securityManager.sanitizeForLogging(null)).toBe(null);
      expect(securityManager.sanitizeForLogging('string')).toBe('string');
      expect(securityManager.sanitizeForLogging(123)).toBe(123);
      expect(securityManager.sanitizeForLogging(true)).toBe(true);
    });
  });

  describe('generateSecureString', () => {
    it('should generate string of specified length', () => {
      const result = securityManager.generateSecureString(32);

      expect(result).toHaveLength(32);
      expect(typeof result).toBe('string');
    });

    it('should generate different strings each time', () => {
      const result1 = securityManager.generateSecureString(16);
      const result2 = securityManager.generateSecureString(16);

      expect(result1).not.toBe(result2);
    });

    it('should use allowed characters only', () => {
      const result = securityManager.generateSecureString(100);
      const allowedChars = /^[A-Za-z0-9\-_]+$/;

      expect(allowedChars.test(result)).toBe(true);
    });
  });

  describe('utility functions', () => {
    it('should audit payment security', () => {
      const config: PaymentConfig = {
        apiKey: 'test_1234567890abcdef1234567890abcdef',
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        webhookSecret: 'webhook_secret_1234567890abcdef'
      };

      const result = auditPaymentSecurity(config);

      expect(result.passed).toBe(true);
      expect(result.score).toBeGreaterThan(70);
    });

    it('should validate API key security', () => {
      const result = validateApiKeySecurity(
        'test_1234567890abcdef1234567890abcdef',
        'test'
      );

      if (!result.isValid) {
        console.log('Utility function validation issues:', result.issues);
      }

      expect(result.isValid).toBe(true);
      expect(result.strength).toBe('strong');
    });
  });
});
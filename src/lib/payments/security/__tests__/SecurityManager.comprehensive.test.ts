import { describe, it, expect, beforeEach } from 'vitest';
import { SecurityManager } from '../SecurityManager';
import type { PaymentConfig } from '../../types';

describe('SecurityManager - Comprehensive Security Tests', () => {
  let securityManager: SecurityManager;

  beforeEach(() => {
    securityManager = SecurityManager.getInstance();
  });

  describe('API Key Security Analysis', () => {
    it('should detect weak API keys with low entropy', () => {
      const weakKeys = [
        'test_1111111111111111111111111111111111',
        'test_abcdefghijklmnopqrstuvwxyz123456789',
        'test_password123456789012345678901234',
        'test_default_key_1234567890123456789012'
      ];

      weakKeys.forEach(apiKey => {
        const result = securityManager.validateApiKeySecurity(apiKey, 'test');
        expect(result.strength).toBe('weak');
        expect(result.issues.length).toBeGreaterThan(0);
      });
    });

    it('should recognize strong API keys with high entropy', () => {
      const strongKeys = [
        'test_sk_7f8e9d6c5b4a3928f7e6d5c4b3a29187f6e5d4c3b2a19087f6e5d4c3b2a1',
        'live_sk_9a8b7c6d5e4f3g2h1i0j9k8l7m6n5o4p3q2r1s0t9u8v7w6x5y4z3a2b1c0'
      ];

      strongKeys.forEach(apiKey => {
        const mode = apiKey.startsWith('test_') ? 'test' : 'live';
        const result = securityManager.validateApiKeySecurity(apiKey, mode);
        expect(result.strength).toBe('strong');
        expect(result.isValid).toBe(true);
      });
    });

    it('should detect repeated character patterns', () => {
      const repeatedKeys = [
        'test_sk_aaaaabbbbbcccccdddddeeeeefffff1234',
        'test_sk_123123123123123123123123123123123'
      ];

      repeatedKeys.forEach(apiKey => {
        const result = securityManager.validateApiKeySecurity(apiKey, 'test');
        expect(result.issues.some(issue => 
          issue.includes('repeated character patterns')
        )).toBe(true);
      });
    });

    it('should validate character diversity', () => {
      const lowDiversityKey = 'test_sk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
      const result = securityManager.validateApiKeySecurity(lowDiversityKey, 'test');
      
      expect(result.issues.some(issue => 
        issue.includes('character diversity')
      )).toBe(true);
    });

    it('should detect common weak patterns', () => {
      const commonWeakKeys = [
        'test_sk_123456789012345678901234567890123',
        'test_sk_abcdefghijklmnopqrstuvwxyz1234567',
        'test_sk_password123456789012345678901234',
        'test_sk_default_key_123456789012345678901'
      ];

      commonWeakKeys.forEach(apiKey => {
        const result = securityManager.validateApiKeySecurity(apiKey, 'test');
        expect(result.issues.some(issue => 
          issue.includes('default') || issue.includes('example') || issue.includes('weak')
        )).toBe(true);
      });
    });
  });

  describe('Comprehensive Security Audit', () => {
    it('should perform thorough security audit with scoring', () => {
      const configs = [
        // Secure configuration
        {
          config: {
            mode: 'test' as const,
            theme: 'light' as const,
            linkType: 'dynamic' as const,
            apiKey: 'test_sk_7f8e9d6c5b4a3928f7e6d5c4b3a29187f6e5d4c3b2a19087f6e5d4c3b2a1',
            webhookSecret: 'wh_sec_9a8b7c6d5e4f3g2h1i0j9k8l7m6n5o4p3q2r1s0t9u8v7w6x5y4z3a2b1c0'
          },
          expectedScore: 90
        },
        // Moderately secure configuration
        {
          config: {
            mode: 'test' as const,
            theme: 'light' as const,
            linkType: 'dynamic' as const,
            apiKey: 'test_sk_1234567890abcdef1234567890abcdef',
            webhookSecret: 'webhook_secret_1234567890abcdef1234567890abcdef'
          },
          expectedScore: 70
        },
        // Insecure configuration
        {
          config: {
            mode: 'live' as const,
            theme: 'light' as const,
            linkType: 'dynamic' as const,
            apiKey: 'test_weak_key_123456', // Wrong prefix for live mode
            webhookSecret: 'weak_secret'
          },
          expectedScore: 30
        }
      ];

      configs.forEach(({ config, expectedScore }) => {
        const audit = securityManager.auditSecurity(config);
        expect(audit.score).toBeCloseTo(expectedScore, 20); // Allow 20 point variance
        expect(audit.passed).toBe(audit.score >= 70 && !audit.issues.some(i => i.severity === 'critical'));
      });
    });

    it('should categorize security issues correctly', () => {
      const insecureConfig: PaymentConfig = {
        mode: 'live',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_weak_key', // Multiple issues
        webhookSecret: 'weak' // Too short
      };

      const audit = securityManager.auditSecurity(insecureConfig);
      
      const categories = new Set(audit.issues.map(issue => issue.category));
      expect(categories.has('configuration')).toBe(true);
      
      const severities = new Set(audit.issues.map(issue => issue.severity));
      expect(severities.has('critical') || severities.has('high')).toBe(true);
    });

    it('should provide actionable security recommendations', () => {
      const weakConfig: PaymentConfig = {
        mode: 'test',
        theme: 'light',
        linkType: 'dynamic',
        apiKey: 'test_1234567890123456', // Weak but valid
        webhookSecret: '1234567890123456' // Minimum length but weak
      };

      const audit = securityManager.auditSecurity(weakConfig);
      
      expect(audit.recommendations.length).toBeGreaterThan(0);
      audit.recommendations.forEach(rec => {
        expect(rec.priority).toMatch(/^(low|medium|high)$/);
        expect(rec.category).toMatch(/^(configuration|validation|encryption|access_control)$/);
        expect(rec.message).toBeTruthy();
        expect(rec.action).toBeTruthy();
      });
    });
  });

  describe('Rate Limiting Security', () => {
    it('should implement sliding window rate limiting', () => {
      const clientId = 'test-client-sliding';
      
      // Test normal usage within limits
      for (let i = 0; i < 30; i++) {
        const result = securityManager.checkRateLimit(clientId);
        expect(result.allowed).toBe(true);
      }
      
      // Test exceeding limits
      for (let i = 0; i < 35; i++) {
        securityManager.checkRateLimit(clientId);
      }
      
      const blockedResult = securityManager.checkRateLimit(clientId);
      expect(blockedResult.allowed).toBe(false);
      expect(blockedResult.resetTime).toBeDefined();
    });

    it('should handle multiple clients independently', () => {
      const client1 = 'client-1';
      const client2 = 'client-2';
      
      // Exhaust client1's limit
      for (let i = 0; i < 65; i++) {
        securityManager.checkRateLimit(client1);
      }
      
      // Client1 should be blocked
      expect(securityManager.checkRateLimit(client1).allowed).toBe(false);
      
      // Client2 should still be allowed
      expect(securityManager.checkRateLimit(client2).allowed).toBe(true);
    });

    it('should reset rate limits after time window', () => {
      const clientId = 'test-client-reset';
      
      // Exhaust the limit
      for (let i = 0; i < 65; i++) {
        securityManager.checkRateLimit(clientId);
      }
      
      expect(securityManager.checkRateLimit(clientId).allowed).toBe(false);
      
      // In a real scenario, we'd wait for the time window to pass
      // For testing, we can verify the reset time is set correctly
      const result = securityManager.checkRateLimit(clientId);
      expect(result.resetTime).toBeGreaterThan(Date.now());
    });
  });

  describe('Origin and IP Validation', () => {
    it('should validate origins with wildcard support', () => {
      securityManager.updateSecurityConfig({
        allowedOrigins: [
          'https://example.com',
          '*.trusted.com',
          'https://app.secure.org'
        ]
      });

      // Exact matches
      expect(securityManager.validateOrigin('https://example.com')).toBe(true);
      expect(securityManager.validateOrigin('https://app.secure.org')).toBe(true);
      
      // Wildcard matches
      expect(securityManager.validateOrigin('https://api.trusted.com')).toBe(true);
      expect(securityManager.validateOrigin('https://admin.trusted.com')).toBe(true);
      
      // Should reject non-matching origins
      expect(securityManager.validateOrigin('https://malicious.com')).toBe(false);
      expect(securityManager.validateOrigin('https://fake-trusted.com')).toBe(false);
    });

    it('should handle IP range blocking with CIDR notation', () => {
      securityManager.updateSecurityConfig({
        blockedIpRanges: [
          '192.168.1.0/24',    // Local network
          '10.0.0.0/8',        // Private network
          '172.16.0.0/12',     // Private network
          '127.0.0.1'          // Localhost
        ]
      });

      // Should block IPs in ranges
      expect(securityManager.isIpBlocked('192.168.1.100')).toBe(true);
      expect(securityManager.isIpBlocked('10.5.10.20')).toBe(true);
      expect(securityManager.isIpBlocked('172.20.1.1')).toBe(true);
      expect(securityManager.isIpBlocked('127.0.0.1')).toBe(true);
      
      // Should allow public IPs
      expect(securityManager.isIpBlocked('8.8.8.8')).toBe(false);
      expect(securityManager.isIpBlocked('1.1.1.1')).toBe(false);
      expect(securityManager.isIpBlocked('208.67.222.222')).toBe(false);
    });

    it('should handle edge cases in IP validation', () => {
      securityManager.updateSecurityConfig({
        blockedIpRanges: ['192.168.1.0/24']
      });

      // Edge cases
      expect(securityManager.isIpBlocked('192.168.1.0')).toBe(true);   // Network address
      expect(securityManager.isIpBlocked('192.168.1.255')).toBe(true); // Broadcast address
      expect(securityManager.isIpBlocked('192.168.0.255')).toBe(false); // Outside range
      expect(securityManager.isIpBlocked('192.168.2.1')).toBe(false);   // Outside range
    });
  });

  describe('Data Sanitization Security', () => {
    it('should sanitize nested sensitive data structures', () => {
      const complexData = {
        user: {
          id: '12345',
          apiKey: 'test_sk_secret_key_1234567890abcdef',
          profile: {
            email: 'user@example.com',
            password: 'secret_password_123',
            settings: {
              webhookSecret: 'wh_secret_abcdef123456',
              token: 'bearer_token_xyz789'
            }
          }
        },
        payment: {
          amount: 1000,
          currency: 'USD',
          apiKey: 'live_sk_another_secret_key_abcdef123456'
        }
      };

      const sanitized = securityManager.sanitizeForLogging(complexData);
      
      // Check that sensitive fields are masked
      expect(sanitized.user.apiKey).toMatch(/test\*\*\*cdef/);
      expect(sanitized.user.profile.password).toBe('***');
      expect(sanitized.user.profile.settings.webhookSecret).toMatch(/wh_s\*\*\*3456/);
      expect(sanitized.user.profile.settings.token).toBe('***');
      expect(sanitized.payment.apiKey).toMatch(/live\*\*\*3456/);
      
      // Check that non-sensitive fields are preserved
      expect(sanitized.user.id).toBe('12345');
      expect(sanitized.user.profile.email).toBe('user@example.com');
      expect(sanitized.payment.amount).toBe(1000);
      expect(sanitized.payment.currency).toBe('USD');
    });

    it('should handle arrays in sanitization', () => {
      const dataWithArrays = {
        users: [
          { id: '1', apiKey: 'test_sk_key1_1234567890abcdef' },
          { id: '2', apiKey: 'test_sk_key2_abcdef1234567890' }
        ],
        tokens: ['token_abc123', 'secret_def456', 'key_ghi789']
      };

      const sanitized = securityManager.sanitizeForLogging(dataWithArrays);
      
      expect(sanitized.users[0].apiKey).toMatch(/test\*\*\*cdef/);
      expect(sanitized.users[1].apiKey).toMatch(/test\*\*\*7890/);
      expect(sanitized.tokens).toEqual(['***', '***', '***']);
    });

    it('should handle circular references safely', () => {
      const circularData: any = {
        id: '123',
        apiKey: 'test_sk_circular_key_1234567890abcdef'
      };
      circularData.self = circularData;

      expect(() => {
        const sanitized = securityManager.sanitizeForLogging(circularData);
        expect(sanitized.id).toBe('123');
        expect(sanitized.apiKey).toMatch(/test\*\*\*cdef/);
      }).not.toThrow();
    });
  });

  describe('Security Configuration Management', () => {
    it('should allow secure configuration updates', () => {
      const newConfig = {
        enableApiKeyValidation: true,
        enableConfigurationAudit: true,
        apiKeyMinLength: 64,
        maxRequestsPerMinute: 30,
        allowedOrigins: ['https://secure.example.com']
      };

      securityManager.updateSecurityConfig(newConfig);
      const currentConfig = securityManager.getSecurityConfig();
      
      expect(currentConfig.apiKeyMinLength).toBe(64);
      expect(currentConfig.maxRequestsPerMinute).toBe(30);
      expect(currentConfig.allowedOrigins).toContain('https://secure.example.com');
    });

    it('should generate cryptographically secure random strings', () => {
      const lengths = [16, 32, 64, 128];
      
      lengths.forEach(length => {
        const randomString = securityManager.generateSecureString(length);
        
        expect(randomString.length).toBe(length);
        expect(/^[A-Za-z0-9_-]+$/.test(randomString)).toBe(true);
        
        // Check for reasonable entropy (not perfect but good enough for testing)
        const uniqueChars = new Set(randomString).size;
        expect(uniqueChars).toBeGreaterThan(length * 0.3); // At least 30% unique characters
      });
    });

    it('should ensure generated strings are unique', () => {
      const strings = new Set();
      
      // Generate 100 strings and ensure they're all unique
      for (let i = 0; i < 100; i++) {
        const str = securityManager.generateSecureString(32);
        expect(strings.has(str)).toBe(false);
        strings.add(str);
      }
      
      expect(strings.size).toBe(100);
    });
  });

  describe('Security Edge Cases and Error Handling', () => {
    it('should handle malformed configuration gracefully', () => {
      const malformedConfigs = [
        null,
        undefined,
        {},
        { mode: 'invalid' },
        { apiKey: null },
        { webhookSecret: undefined }
      ];

      malformedConfigs.forEach(config => {
        expect(() => {
          securityManager.auditSecurity(config as any);
        }).not.toThrow();
      });
    });

    it('should handle extreme rate limiting scenarios', () => {
      // Test with very high request volume
      const clientId = 'stress-test-client';
      
      for (let i = 0; i < 1000; i++) {
        expect(() => {
          securityManager.checkRateLimit(clientId);
        }).not.toThrow();
      }
    });

    it('should handle invalid IP addresses gracefully', () => {
      const invalidIPs = [
        '999.999.999.999',
        '192.168.1',
        'not-an-ip',
        '',
        null,
        undefined
      ];

      securityManager.updateSecurityConfig({
        blockedIpRanges: ['192.168.1.0/24']
      });

      invalidIPs.forEach(ip => {
        expect(() => {
          securityManager.isIpBlocked(ip as any);
        }).not.toThrow();
      });
    });

    it('should handle invalid origins gracefully', () => {
      const invalidOrigins = [
        'not-a-url',
        'ftp://invalid.com',
        '',
        null,
        undefined,
        123
      ];

      securityManager.updateSecurityConfig({
        allowedOrigins: ['https://valid.com']
      });

      invalidOrigins.forEach(origin => {
        expect(() => {
          const result = securityManager.validateOrigin(origin as any);
          expect(typeof result).toBe('boolean');
        }).not.toThrow();
      });
    });
  });
});
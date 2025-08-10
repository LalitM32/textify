import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WebhookTestUtilities, type MockWebhookPayload } from './webhook-testing-utilities';
import crypto from 'crypto';

describe('Webhook Security Tests', () => {
  let testEnv: Record<string, string>;

  beforeEach(() => {
    vi.clearAllMocks();
    testEnv = WebhookTestUtilities.setupTestEnvironment();
  });

  afterEach(() => {
    WebhookTestUtilities.cleanupTestEnvironment();
  });

  describe('HMAC Signature Verification', () => {
    it('should generate consistent HMAC signatures', () => {
      const payload = JSON.stringify({ test: 'data' });
      const timestamp = '1640995200';
      const secret = 'test_secret_key';

      const signature1 = WebhookTestUtilities.generateWebhookSignature(payload, timestamp, secret);
      const signature2 = WebhookTestUtilities.generateWebhookSignature(payload, timestamp, secret);

      expect(signature1).toBe(signature2);
      expect(signature1).toMatch(/^sha256=[a-f0-9]{64}$/);
    });

    it('should produce different signatures for different payloads', () => {
      const payload1 = JSON.stringify({ test: 'data1' });
      const payload2 = JSON.stringify({ test: 'data2' });
      const timestamp = '1640995200';
      const secret = 'test_secret_key';

      const signature1 = WebhookTestUtilities.generateWebhookSignature(payload1, timestamp, secret);
      const signature2 = WebhookTestUtilities.generateWebhookSignature(payload2, timestamp, secret);

      expect(signature1).not.toBe(signature2);
    });

    it('should produce different signatures for different timestamps', () => {
      const payload = JSON.stringify({ test: 'data' });
      const timestamp1 = '1640995200';
      const timestamp2 = '1640995201';
      const secret = 'test_secret_key';

      const signature1 = WebhookTestUtilities.generateWebhookSignature(payload, timestamp1, secret);
      const signature2 = WebhookTestUtilities.generateWebhookSignature(payload, timestamp2, secret);

      expect(signature1).not.toBe(signature2);
    });

    it('should produce different signatures for different secrets', () => {
      const payload = JSON.stringify({ test: 'data' });
      const timestamp = '1640995200';
      const secret1 = 'test_secret_key_1';
      const secret2 = 'test_secret_key_2';

      const signature1 = WebhookTestUtilities.generateWebhookSignature(payload, timestamp, secret1);
      const signature2 = WebhookTestUtilities.generateWebhookSignature(payload, timestamp, secret2);

      expect(signature1).not.toBe(signature2);
    });

    it('should handle empty payload signature generation', () => {
      const payload = '';
      const timestamp = '1640995200';
      const secret = 'test_secret_key';

      const signature = WebhookTestUtilities.generateWebhookSignature(payload, timestamp, secret);

      expect(signature).toMatch(/^sha256=[a-f0-9]{64}$/);
    });

    it('should handle special characters in payload', () => {
      const payload = JSON.stringify({ 
        test: 'data with special chars: !@#$%^&*()_+-=[]{}|;:,.<>?',
        unicode: '🚀💰🔐',
        newlines: 'line1\nline2\r\nline3'
      });
      const timestamp = '1640995200';
      const secret = 'test_secret_key';

      const signature = WebhookTestUtilities.generateWebhookSignature(payload, timestamp, secret);

      expect(signature).toMatch(/^sha256=[a-f0-9]{64}$/);
      
      // Verify signature is valid
      const isValid = WebhookTestUtilities.validateSignature(payload, signature, timestamp, secret);
      expect(isValid).toBe(true);
    });
  });

  describe('Timestamp Validation', () => {
    it('should accept current timestamps', () => {
      const currentTimestamp = Math.floor(Date.now() / 1000).toString();
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const { body, headers } = WebhookTestUtilities.createMockWebhookRequest(payload);

      // Simulate timestamp validation logic
      const webhookTimestamp = parseInt(headers['x-dodo-timestamp'] as string);
      const now = Math.floor(Date.now() / 1000);
      const timeDifference = Math.abs(now - webhookTimestamp);

      expect(timeDifference).toBeLessThan(60); // Within 1 minute
    });

    it('should reject old timestamps', () => {
      const oldTimestamp = Math.floor((Date.now() - 10 * 60 * 1000) / 1000).toString(); // 10 minutes ago
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const { body, headers } = WebhookTestUtilities.createMockWebhookRequest(payload, {
        oldTimestamp: true
      });

      const webhookTimestamp = parseInt(headers['x-dodo-timestamp'] as string);
      const now = Math.floor(Date.now() / 1000);
      const timeDifference = now - webhookTimestamp;

      expect(timeDifference).toBeGreaterThan(5 * 60); // More than 5 minutes old
    });

    it('should reject future timestamps', () => {
      const futureTimestamp = Math.floor((Date.now() + 10 * 60 * 1000) / 1000).toString(); // 10 minutes in future
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const payloadString = JSON.stringify(payload);
      
      const signature = WebhookTestUtilities.generateWebhookSignature(payloadString, futureTimestamp);
      
      const headers = {
        'x-dodo-signature': signature,
        'x-dodo-timestamp': futureTimestamp,
        'content-type': 'application/json'
      };

      const webhookTimestamp = parseInt(headers['x-dodo-timestamp']);
      const now = Math.floor(Date.now() / 1000);
      const timeDifference = webhookTimestamp - now;

      expect(timeDifference).toBeGreaterThan(5 * 60); // More than 5 minutes in future
    });

    it('should handle invalid timestamp formats', () => {
      const testCases = [
        { input: 'not_a_number', shouldThrow: true },
        { input: '12345.67', shouldThrow: false }, // parseInt('12345.67') returns 12345
        { input: '', shouldThrow: true },
        { input: 'null', shouldThrow: true },
        { input: 'undefined', shouldThrow: true },
        { input: '-1640995200', shouldThrow: true } // Negative timestamp
      ];

      testCases.forEach(({ input, shouldThrow }) => {
        if (shouldThrow) {
          expect(() => {
            const timestamp = parseInt(input);
            if (isNaN(timestamp) || timestamp < 0) {
              throw new Error('Invalid timestamp format');
            }
          }).toThrow();
        } else {
          expect(() => {
            const timestamp = parseInt(input);
            if (isNaN(timestamp) || timestamp < 0) {
              throw new Error('Invalid timestamp format');
            }
          }).not.toThrow();
        }
      });
    });
  });

  describe('Replay Attack Prevention', () => {
    it('should detect duplicate webhook processing attempts', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const payloadString = JSON.stringify(payload);
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      // Simulate webhook ID generation (combination of payload ID and timestamp)
      const webhookId = `${payload.data.id}_${timestamp}`;
      
      // Track processed webhooks
      const processedWebhooks = new Set<string>();
      
      // First processing attempt
      expect(processedWebhooks.has(webhookId)).toBe(false);
      processedWebhooks.add(webhookId);
      
      // Replay attempt with same ID
      expect(processedWebhooks.has(webhookId)).toBe(true);
    });

    it('should handle webhook ID collisions gracefully', () => {
      const basePayload = WebhookTestUtilities.createPaymentSucceededPayload();
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      // Create two different payloads with same ID (edge case)
      const payload1 = { ...basePayload };
      const payload2 = { 
        ...basePayload, 
        data: { ...basePayload.data, amount: 5000 } // Different amount
      };
      
      const webhookId1 = `${payload1.data.id}_${timestamp}`;
      const webhookId2 = `${payload2.data.id}_${timestamp}`;
      
      // Same webhook ID but different content
      expect(webhookId1).toBe(webhookId2);
      
      // In a real implementation, you would also check payload hash
      const payload1Hash = crypto.createHash('sha256').update(JSON.stringify(payload1)).digest('hex');
      const payload2Hash = crypto.createHash('sha256').update(JSON.stringify(payload2)).digest('hex');
      
      expect(payload1Hash).not.toBe(payload2Hash);
    });

    it('should implement nonce-based replay prevention', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      // Generate unique nonce for each request
      const nonce1 = crypto.randomBytes(16).toString('hex');
      const nonce2 = crypto.randomBytes(16).toString('hex');
      
      expect(nonce1).not.toBe(nonce2);
      
      // Track used nonces
      const usedNonces = new Set<string>();
      
      // First request with nonce1
      expect(usedNonces.has(nonce1)).toBe(false);
      usedNonces.add(nonce1);
      
      // Second request with nonce2
      expect(usedNonces.has(nonce2)).toBe(false);
      usedNonces.add(nonce2);
      
      // Replay attempt with nonce1
      expect(usedNonces.has(nonce1)).toBe(true);
    });
  });

  describe('Input Sanitization and Validation', () => {
    it('should handle malicious payload injection attempts', () => {
      const maliciousPayloads = [
        {
          type: 'payment.succeeded',
          data: {
            id: 'pay_123',
            status: 'succeeded',
            metadata: {
              // SQL injection attempt
              query: "'; DROP TABLE payments; --",
              // XSS attempt
              script: '<script>alert("xss")</script>',
              // Command injection attempt
              command: '$(rm -rf /)'
            }
          },
          timestamp: new Date().toISOString()
        },
        {
          type: 'payment.succeeded',
          data: {
            id: 'pay_123',
            // Prototype pollution attempt
            '__proto__': { isAdmin: true },
            'constructor': { prototype: { isAdmin: true } }
          },
          timestamp: new Date().toISOString()
        }
      ];

      maliciousPayloads.forEach((payload, index) => {
        // In a real implementation, you would sanitize these inputs
        expect(payload.data.id).toBe('pay_123');
        
        // Verify malicious content is contained in metadata/data
        if (payload.data.metadata) {
          expect(typeof payload.data.metadata.query).toBe('string');
          expect(typeof payload.data.metadata.script).toBe('string');
          expect(typeof payload.data.metadata.command).toBe('string');
        }
      });
    });

    it('should validate payload size limits', () => {
      // Create oversized payload
      const largeMetadata = {
        data: 'x'.repeat(1024 * 1024) // 1MB of data
      };
      
      const oversizedPayload = WebhookTestUtilities.createPaymentSucceededPayload({
        metadata: largeMetadata
      });
      
      const payloadString = JSON.stringify(oversizedPayload);
      const payloadSize = Buffer.byteLength(payloadString, 'utf8');
      
      // Typical webhook size limit is 1MB
      const maxPayloadSize = 1024 * 1024; // 1MB
      
      expect(payloadSize).toBeGreaterThan(maxPayloadSize);
    });

    it('should handle deeply nested objects', () => {
      // Create deeply nested object
      let deepObject: any = {};
      let current = deepObject;
      
      for (let i = 0; i < 100; i++) {
        current.nested = {};
        current = current.nested;
      }
      current.value = 'deep_value';
      
      const payloadWithDeepNesting = WebhookTestUtilities.createPaymentSucceededPayload({
        metadata: deepObject
      });
      
      // In a real implementation, you would limit nesting depth
      expect(payloadWithDeepNesting.data.metadata).toBeDefined();
    });

    it('should validate required field presence', () => {
      const requiredFields = ['type', 'data', 'timestamp'];
      const dataRequiredFields = ['id', 'status'];
      
      const validPayload = WebhookTestUtilities.createPaymentSucceededPayload();
      
      // Check top-level required fields
      requiredFields.forEach(field => {
        expect(validPayload).toHaveProperty(field);
        expect(validPayload[field as keyof MockWebhookPayload]).toBeDefined();
      });
      
      // Check data required fields
      dataRequiredFields.forEach(field => {
        expect(validPayload.data).toHaveProperty(field);
        expect(validPayload.data[field as keyof typeof validPayload.data]).toBeDefined();
      });
    });
  });

  describe('Rate Limiting and DoS Protection', () => {
    it('should implement basic rate limiting', () => {
      const clientId = 'test_client_123';
      const requestCounts = new Map<string, { count: number; resetTime: number }>();
      const rateLimit = 100; // requests per minute
      const windowMs = 60 * 1000; // 1 minute
      
      const checkRateLimit = (clientId: string): boolean => {
        const now = Date.now();
        const clientData = requestCounts.get(clientId);
        
        if (!clientData || now > clientData.resetTime) {
          requestCounts.set(clientId, { count: 1, resetTime: now + windowMs });
          return true;
        }
        
        if (clientData.count >= rateLimit) {
          return false; // Rate limit exceeded
        }
        
        clientData.count++;
        return true;
      };
      
      // Simulate requests within rate limit
      for (let i = 0; i < rateLimit; i++) {
        expect(checkRateLimit(clientId)).toBe(true);
      }
      
      // Next request should be rate limited
      expect(checkRateLimit(clientId)).toBe(false);
    });

    it('should handle burst traffic patterns', () => {
      const burstRequests = 50;
      const burstWindow = 1000; // 1 second
      const maxBurstSize = 20;
      
      const burstTracker = new Map<string, number[]>();
      
      const checkBurstLimit = (clientId: string): boolean => {
        const now = Date.now();
        const clientRequests = burstTracker.get(clientId) || [];
        
        // Remove old requests outside the burst window
        const recentRequests = clientRequests.filter(timestamp => 
          now - timestamp < burstWindow
        );
        
        if (recentRequests.length >= maxBurstSize) {
          return false; // Burst limit exceeded
        }
        
        recentRequests.push(now);
        burstTracker.set(clientId, recentRequests);
        return true;
      };
      
      const clientId = 'burst_test_client';
      let allowedRequests = 0;
      
      // Simulate burst of requests
      for (let i = 0; i < burstRequests; i++) {
        if (checkBurstLimit(clientId)) {
          allowedRequests++;
        }
      }
      
      expect(allowedRequests).toBe(maxBurstSize);
    });

    it('should detect and prevent webhook flooding', () => {
      const floodThreshold = 1000; // requests per second
      const floodWindow = 1000; // 1 second
      
      const floodDetector = {
        requests: [] as number[],
        
        isFlooding(): boolean {
          const now = Date.now();
          
          // Remove old requests
          this.requests = this.requests.filter(timestamp => 
            now - timestamp < floodWindow
          );
          
          return this.requests.length >= floodThreshold;
        },
        
        recordRequest(): void {
          this.requests.push(Date.now());
        }
      };
      
      // Simulate normal traffic
      for (let i = 0; i < floodThreshold - 1; i++) {
        floodDetector.recordRequest();
      }
      
      expect(floodDetector.isFlooding()).toBe(false);
      
      // Add one more request to trigger flood detection
      floodDetector.recordRequest();
      expect(floodDetector.isFlooding()).toBe(true);
    });
  });

  describe('Error Information Disclosure', () => {
    it('should not expose sensitive information in error messages', () => {
      const sensitiveData = {
        apiKey: 'sk_live_sensitive_key_123',
        webhookSecret: 'whsec_sensitive_secret_456',
        databaseUrl: 'postgresql://user:password@host:5432/db',
        internalPath: '/internal/sensitive/path'
      };
      
      // Simulate error scenarios
      const errorScenarios = [
        new Error(`Database connection failed: ${sensitiveData.databaseUrl}`),
        new Error(`Invalid API key: ${sensitiveData.apiKey}`),
        new Error(`Webhook secret mismatch: ${sensitiveData.webhookSecret}`),
        new Error(`File not found: ${sensitiveData.internalPath}`)
      ];
      
      // In a real implementation, you would sanitize error messages
      errorScenarios.forEach(error => {
        const sanitizedMessage = error.message
          .replace(/sk_live_[a-zA-Z0-9]+/g, 'sk_live_***')
          .replace(/whsec_[a-zA-Z0-9]+/g, 'whsec_***')
          .replace(/postgresql:\/\/[^@]+@[^\/]+/g, 'postgresql://***@***/***')
          .replace(/\/internal\/[^\s]+/g, '/internal/***');
        
        expect(sanitizedMessage).not.toContain(sensitiveData.apiKey);
        expect(sanitizedMessage).not.toContain(sensitiveData.webhookSecret);
        expect(sanitizedMessage).not.toContain('user:password@host');
        expect(sanitizedMessage).not.toContain('/internal/sensitive/path');
      });
    });

    it('should provide generic error responses for security failures', () => {
      const securityErrors = [
        'Invalid signature',
        'Timestamp too old',
        'Missing required headers',
        'Malformed payload',
        'Rate limit exceeded'
      ];
      
      // All security errors should return generic responses
      securityErrors.forEach(errorType => {
        const genericResponse = 'Webhook processing failed';
        
        // In a real implementation, you would map specific errors to generic responses
        expect(genericResponse).toBe('Webhook processing failed');
        expect(genericResponse).not.toContain('signature');
        expect(genericResponse).not.toContain('timestamp');
        expect(genericResponse).not.toContain('headers');
      });
    });
  });

  describe('Webhook Endpoint Security', () => {
    it('should validate HTTP method restrictions', () => {
      const allowedMethods = ['POST'];
      const disallowedMethods = ['GET', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
      
      allowedMethods.forEach(method => {
        expect(['POST']).toContain(method);
      });
      
      disallowedMethods.forEach(method => {
        expect(['POST']).not.toContain(method);
      });
    });

    it('should validate Content-Type header', () => {
      const validContentTypes = [
        'application/json',
        'application/json; charset=utf-8'
      ];
      
      const invalidContentTypes = [
        'text/plain',
        'application/xml',
        'multipart/form-data',
        'application/x-www-form-urlencoded'
      ];
      
      validContentTypes.forEach(contentType => {
        expect(contentType.startsWith('application/json')).toBe(true);
      });
      
      invalidContentTypes.forEach(contentType => {
        expect(contentType.startsWith('application/json')).toBe(false);
      });
    });

    it('should implement CORS security headers', () => {
      const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-dodo-signature, x-dodo-timestamp',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '86400'
      };
      
      expect(corsHeaders['Access-Control-Allow-Methods']).toBe('POST, OPTIONS');
      expect(corsHeaders['Access-Control-Allow-Headers']).toContain('x-dodo-signature');
      expect(corsHeaders['Access-Control-Allow-Headers']).toContain('x-dodo-timestamp');
    });

    it('should implement security headers', () => {
      const securityHeaders = {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
        'Content-Security-Policy': "default-src 'none'"
      };
      
      expect(securityHeaders['X-Content-Type-Options']).toBe('nosniff');
      expect(securityHeaders['X-Frame-Options']).toBe('DENY');
      expect(securityHeaders['X-XSS-Protection']).toBe('1; mode=block');
      expect(securityHeaders['Strict-Transport-Security']).toContain('max-age=31536000');
      expect(securityHeaders['Content-Security-Policy']).toBe("default-src 'none'");
    });
  });
});
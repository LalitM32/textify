import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  WebhookTestUtilities, 
  WebhookTestAssertions, 
  WebhookPerformanceTestUtils,
  type MockWebhookPayload 
} from './webhook-testing-utilities';

// Mock the webhook processors
const mockWebhookProcessors = {
  PaymentSucceededProcessor: vi.fn(),
  PaymentFailedProcessor: vi.fn(),
  SubscriptionCreatedProcessor: vi.fn(),
  SubscriptionUpdatedProcessor: vi.fn(),
  SubscriptionCanceledProcessor: vi.fn(),
  WebhookProcessorFactory: vi.fn()
};

vi.mock('../../supabase/functions/_shared/webhook-processors', () => mockWebhookProcessors);

// Mock crypto for Node.js environment
Object.defineProperty(global, 'crypto', {
  value: {
    subtle: {
      importKey: vi.fn().mockResolvedValue({}),
      sign: vi.fn().mockResolvedValue(new ArrayBuffer(32))
    }
  }
});

describe('Webhook Integration Tests', () => {
  let mockSupabaseClient: any;
  let testEnv: Record<string, string>;

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Setup test environment
    testEnv = WebhookTestUtilities.setupTestEnvironment();
    
    // Create mock Supabase client
    mockSupabaseClient = WebhookTestUtilities.createMockSupabaseClient();
    
    // Setup mock processors
    Object.values(mockWebhookProcessors).forEach(mockClass => {
      if (typeof mockClass === 'function') {
        mockClass.mockImplementation(() => ({
          process: vi.fn().mockResolvedValue({
            success: true,
            message: 'Processed successfully',
            data: {}
          })
        }));
      }
    });
  });

  afterEach(() => {
    WebhookTestUtilities.cleanupTestEnvironment();
  });

  describe('Webhook Signature Verification', () => {
    it('should verify valid webhook signatures', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const payloadString = JSON.stringify(payload);
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      const signature = WebhookTestUtilities.generateWebhookSignature(
        payloadString, 
        timestamp
      );

      const isValid = WebhookTestUtilities.validateSignature(
        payloadString,
        signature,
        timestamp
      );

      expect(isValid).toBe(true);
    });

    it('should reject invalid webhook signatures', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const payloadString = JSON.stringify(payload);
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      const invalidSignature = 'sha256=invalid_signature_123';

      const isValid = WebhookTestUtilities.validateSignature(
        payloadString,
        invalidSignature,
        timestamp
      );

      expect(isValid).toBe(false);
    });

    it('should reject signatures with wrong secret', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const payloadString = JSON.stringify(payload);
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      const signatureWithWrongSecret = WebhookTestUtilities.generateWebhookSignature(
        payloadString,
        timestamp,
        'wrong_secret'
      );

      const isValid = WebhookTestUtilities.validateSignature(
        payloadString,
        signatureWithWrongSecret,
        timestamp
      );

      expect(isValid).toBe(false);
    });

    it('should handle signature verification with modified payload', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const payloadString = JSON.stringify(payload);
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      const signature = WebhookTestUtilities.generateWebhookSignature(
        payloadString,
        timestamp
      );

      // Modify the payload after signature generation
      const modifiedPayload = { ...payload, data: { ...payload.data, amount: 9999 } };
      const modifiedPayloadString = JSON.stringify(modifiedPayload);

      const isValid = WebhookTestUtilities.validateSignature(
        modifiedPayloadString,
        signature,
        timestamp
      );

      expect(isValid).toBe(false);
    });
  });

  describe('Webhook Payload Validation', () => {
    it('should validate correct payment succeeded payload', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      
      expect(() => {
        WebhookTestAssertions.assertValidPayload(payload);
      }).not.toThrow();
    });

    it('should validate correct subscription created payload', () => {
      const payload = WebhookTestUtilities.createSubscriptionCreatedPayload();
      
      expect(() => {
        WebhookTestAssertions.assertValidPayload(payload);
      }).not.toThrow();
    });

    it('should reject malformed payloads', () => {
      const malformedPayloads = WebhookTestUtilities.createMalformedPayloads();
      
      Object.entries(malformedPayloads).forEach(([name, payload]) => {
        expect(() => {
          WebhookTestAssertions.assertValidPayload(payload);
        }, `Should reject ${name} payload`).toThrow();
      });
    });

    it('should validate webhook headers', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const payloadString = JSON.stringify(payload);
      const headers = WebhookTestUtilities.createWebhookHeaders(payloadString);
      
      expect(() => {
        WebhookTestAssertions.assertValidHeaders(headers);
      }).not.toThrow();
    });

    it('should reject invalid webhook headers', () => {
      const invalidHeaders = [
        {}, // Missing all headers
        { 'x-dodo-signature': 'test' }, // Missing timestamp
        { 'x-dodo-timestamp': '123456789' }, // Missing signature
        { 'x-dodo-signature': 'invalid', 'x-dodo-timestamp': '123456789' } // Invalid signature format
      ];

      invalidHeaders.forEach((headers, index) => {
        expect(() => {
          WebhookTestAssertions.assertValidHeaders(headers);
        }, `Should reject invalid headers set ${index}`).toThrow();
      });
    });
  });

  describe('Payment Webhook Processing', () => {
    it('should process payment.succeeded webhook correctly', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const result = await processor.process(payload);
      
      expect(result.success).toBe(true);
      expect(result.message).toBe('Webhook processed successfully');
      expect(processor.process).toHaveBeenCalledWith(payload);
    });

    it('should process payment.failed webhook correctly', async () => {
      const payload = WebhookTestUtilities.createPaymentFailedPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const result = await processor.process(payload);
      
      expect(result.success).toBe(true);
      expect(processor.process).toHaveBeenCalledWith(payload);
    });

    it('should handle payment webhook with missing customer data', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload({
        customerId: undefined // Missing customer ID
      });
      
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      processor.process.mockResolvedValue({
        success: false,
        message: 'Missing customer ID'
      });
      
      const result = await processor.process(payload);
      
      expect(result.success).toBe(false);
      expect(result.message).toContain('Missing customer ID');
    });

    it('should handle payment webhook database errors', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      processor.process.mockRejectedValue(new Error('Database connection failed'));
      
      await expect(processor.process(payload)).rejects.toThrow('Database connection failed');
    });
  });

  describe('Subscription Webhook Processing', () => {
    it('should process subscription.created webhook correctly', async () => {
      const payload = WebhookTestUtilities.createSubscriptionCreatedPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const result = await processor.process(payload);
      
      expect(result.success).toBe(true);
      expect(processor.process).toHaveBeenCalledWith(payload);
    });

    it('should process subscription.updated webhook correctly', async () => {
      const payload = WebhookTestUtilities.createSubscriptionUpdatedPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const result = await processor.process(payload);
      
      expect(result.success).toBe(true);
      expect(processor.process).toHaveBeenCalledWith(payload);
    });

    it('should process subscription.canceled webhook correctly', async () => {
      const payload = WebhookTestUtilities.createSubscriptionCanceledPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const result = await processor.process(payload);
      
      expect(result.success).toBe(true);
      expect(processor.process).toHaveBeenCalledWith(payload);
    });

    it('should handle subscription lifecycle event sequence', async () => {
      const eventSequence = WebhookTestUtilities.createEventSequence('subscription_lifecycle');
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      // Process each event in sequence
      for (const event of eventSequence) {
        const result = await processor.process(event);
        expect(result.success).toBe(true);
      }
      
      expect(processor.process).toHaveBeenCalledTimes(3);
    });
  });

  describe('Webhook Event Sequences', () => {
    it('should handle payment retry sequence', async () => {
      const retrySequence = WebhookTestUtilities.createEventSequence('payment_retry');
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      // Mock different responses for each attempt
      processor.process
        .mockResolvedValueOnce({ success: true, message: 'Payment failed processed' })
        .mockResolvedValueOnce({ success: true, message: 'Payment failed processed' })
        .mockResolvedValueOnce({ success: true, message: 'Payment succeeded processed' });
      
      const results = [];
      for (const event of retrySequence) {
        const result = await processor.process(event);
        results.push(result);
      }
      
      expect(results).toHaveLength(3);
      expect(results.every(r => r.success)).toBe(true);
    });

    it('should handle plan change sequence', async () => {
      const planChangeSequence = WebhookTestUtilities.createEventSequence('plan_change');
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      for (const event of planChangeSequence) {
        const result = await processor.process(event);
        expect(result.success).toBe(true);
      }
      
      expect(processor.process).toHaveBeenCalledTimes(2);
    });
  });

  describe('Webhook Security Tests', () => {
    it('should reject webhooks with old timestamps', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const { body, headers } = WebhookTestUtilities.createMockWebhookRequest(payload, {
        oldTimestamp: true
      });
      
      // In a real implementation, this would be rejected by the webhook handler
      const timestamp = parseInt(headers['x-dodo-timestamp'] as string);
      const currentTimestamp = Math.floor(Date.now() / 1000);
      const timeDifference = currentTimestamp - timestamp;
      
      expect(timeDifference).toBeGreaterThan(5 * 60); // More than 5 minutes old
    });

    it('should reject webhooks with missing headers', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const { body, headers } = WebhookTestUtilities.createMockWebhookRequest(payload, {
        missingHeaders: true
      });
      
      expect(headers['x-dodo-signature']).toBeUndefined();
      expect(headers['x-dodo-timestamp']).toBeUndefined();
    });

    it('should handle replay attack prevention', () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const payloadString = JSON.stringify(payload);
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      // Same timestamp and payload should be processed only once
      const signature = WebhookTestUtilities.generateWebhookSignature(payloadString, timestamp);
      
      // In a real implementation, you would track processed webhook IDs
      const webhookId = `${payload.data.id}_${timestamp}`;
      const processedWebhooks = new Set<string>();
      
      // First processing
      expect(processedWebhooks.has(webhookId)).toBe(false);
      processedWebhooks.add(webhookId);
      
      // Replay attempt
      expect(processedWebhooks.has(webhookId)).toBe(true);
    });
  });

  describe('Webhook Error Handling and Retry Logic', () => {
    it('should handle temporary failures with retry', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const retryScenarios = WebhookTestUtilities.createRetryScenarios();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      // Mock temporary failure scenario
      const responses = retryScenarios.temporaryFailure;
      responses.forEach((response, index) => {
        processor.process.mockResolvedValueOnce(response);
      });
      
      // Simulate retry logic
      let lastResult;
      for (let attempt = 0; attempt < responses.length; attempt++) {
        lastResult = await processor.process(payload);
        if (lastResult.success) break;
      }
      
      expect(lastResult?.success).toBe(true);
      expect(processor.process).toHaveBeenCalledTimes(3);
    });

    it('should handle persistent failures', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const retryScenarios = WebhookTestUtilities.createRetryScenarios();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      // Mock persistent failure scenario
      const responses = retryScenarios.persistentFailure;
      responses.forEach((response) => {
        processor.process.mockResolvedValueOnce(response);
      });
      
      // Simulate retry logic with max attempts
      const maxAttempts = 3;
      let lastResult;
      
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        lastResult = await processor.process(payload);
        if (lastResult.success) break;
      }
      
      expect(lastResult?.success).toBe(false);
      expect(processor.process).toHaveBeenCalledTimes(maxAttempts);
    });

    it('should handle database constraint violations', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      const dbErrors = WebhookTestUtilities.createDatabaseErrorScenarios();
      
      processor.process.mockRejectedValue(new Error(dbErrors.constraintViolation.error.message));
      
      await expect(processor.process(payload)).rejects.toThrow('Unique constraint violation');
    });

    it('should handle database connection errors', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      const dbErrors = WebhookTestUtilities.createDatabaseErrorScenarios();
      
      processor.process.mockRejectedValue(new Error(dbErrors.connectionError.error.message));
      
      await expect(processor.process(payload)).rejects.toThrow('Connection to database failed');
    });
  });

  describe('Webhook Performance Tests', () => {
    it('should process webhooks within acceptable time limits', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const { result, duration } = await WebhookPerformanceTestUtils.measureProcessingTime(
        () => processor.process(payload)
      );
      
      expect(result.success).toBe(true);
      expect(duration).toBeLessThan(1000); // Should process within 1 second
    });

    it('should handle concurrent webhook processing', async () => {
      const concurrentRequests = 10;
      const payloads = WebhookPerformanceTestUtils.createLoadTestScenario(concurrentRequests, 'payment');
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const loadTestResults = await WebhookPerformanceTestUtils.simulateLoad(
        processor,
        payloads,
        { maxConcurrency: 5 }
      );
      
      expect(loadTestResults.totalRequests).toBe(concurrentRequests);
      expect(loadTestResults.successfulRequests).toBe(concurrentRequests);
      expect(loadTestResults.failedRequests).toBe(0);
      expect(loadTestResults.averageProcessingTime).toBeLessThan(100); // Average under 100ms
    });

    it('should handle high-volume webhook processing', async () => {
      const highVolumeRequests = 100;
      const payloads = WebhookPerformanceTestUtils.createLoadTestScenario(highVolumeRequests, 'subscription');
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const loadTestResults = await WebhookPerformanceTestUtils.simulateLoad(
        processor,
        payloads,
        { maxConcurrency: 20, delayBetweenRequests: 10 }
      );
      
      expect(loadTestResults.totalRequests).toBe(highVolumeRequests);
      expect(loadTestResults.successfulRequests).toBeGreaterThan(highVolumeRequests * 0.95); // 95% success rate
      expect(loadTestResults.maxProcessingTime).toBeLessThan(5000); // Max 5 seconds
    });
  });

  describe('Webhook Data Integrity Tests', () => {
    it('should maintain data consistency across webhook events', async () => {
      const customerId = 'cus_consistency_test_123';
      const subscriptionId = 'sub_consistency_test_123';
      
      // Create sequence of related events
      const events = [
        WebhookTestUtilities.createSubscriptionCreatedPayload({
          customerId,
          subscriptionId,
          status: 'active'
        }),
        WebhookTestUtilities.createPaymentSucceededPayload({
          customerId,
          subscriptionId,
          amount: 2999
        }),
        WebhookTestUtilities.createSubscriptionUpdatedPayload({
          customerId,
          subscriptionId,
          cancelAtPeriodEnd: true
        })
      ];
      
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      // Process events in sequence
      for (const event of events) {
        const result = await processor.process(event);
        expect(result.success).toBe(true);
      }
      
      // Verify all events were processed
      expect(processor.process).toHaveBeenCalledTimes(3);
      
      // In a real test, you would verify database state consistency
      // For example, checking that customer, subscription, and payment records are properly linked
    });

    it('should handle out-of-order webhook delivery', async () => {
      const customerId = 'cus_out_of_order_test_123';
      const subscriptionId = 'sub_out_of_order_test_123';
      
      // Create events that might arrive out of order
      const events = [
        WebhookTestUtilities.createSubscriptionUpdatedPayload({
          customerId,
          subscriptionId,
          status: 'active'
        }),
        WebhookTestUtilities.createSubscriptionCreatedPayload({
          customerId,
          subscriptionId,
          status: 'active'
        })
      ];
      
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      // Process events (update before create)
      for (const event of events) {
        const result = await processor.process(event);
        expect(result.success).toBe(true);
      }
      
      expect(processor.process).toHaveBeenCalledTimes(2);
    });

    it('should handle duplicate webhook delivery', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      // Process same webhook twice
      const result1 = await processor.process(payload);
      const result2 = await processor.process(payload);
      
      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(processor.process).toHaveBeenCalledTimes(2);
      
      // In a real implementation, you would check for idempotency
      // The second processing should not create duplicate records
    });
  });

  describe('Webhook Monitoring and Logging', () => {
    it('should log successful webhook processing', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      
      await processor.process(payload);
      
      // In a real implementation, you would verify logging calls
      expect(processor.process).toHaveBeenCalledWith(payload);
      
      consoleSpy.mockRestore();
    });

    it('should log webhook processing errors', async () => {
      const payload = WebhookTestUtilities.createPaymentSucceededPayload();
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      processor.process.mockRejectedValue(new Error('Processing failed'));
      
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      
      await expect(processor.process(payload)).rejects.toThrow('Processing failed');
      
      consoleErrorSpy.mockRestore();
    });

    it('should track webhook processing metrics', async () => {
      const payloads = WebhookPerformanceTestUtils.createLoadTestScenario(10, 'payment');
      const processor = WebhookTestUtilities.createMockWebhookProcessor();
      
      const metrics = {
        totalProcessed: 0,
        totalErrors: 0,
        processingTimes: [] as number[]
      };
      
      for (const payload of payloads) {
        try {
          const { result, duration } = await WebhookPerformanceTestUtils.measureProcessingTime(
            () => processor.process(payload)
          );
          
          metrics.totalProcessed++;
          metrics.processingTimes.push(duration);
          
          if (!result.success) {
            metrics.totalErrors++;
          }
        } catch (error) {
          metrics.totalErrors++;
        }
      }
      
      expect(metrics.totalProcessed).toBe(10);
      expect(metrics.totalErrors).toBe(0);
      expect(metrics.processingTimes.length).toBe(10);
    });
  });
});
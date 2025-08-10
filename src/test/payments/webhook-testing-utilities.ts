import { vi } from 'vitest';
import crypto from 'crypto';

/**
 * Webhook testing utilities for Dodo Payments integration
 */

export interface MockWebhookPayload {
  type: 'payment.succeeded' | 'payment.failed' | 'subscription.created' | 'subscription.updated' | 'subscription.canceled';
  data: {
    id: string;
    status: string;
    amount?: number;
    currency?: string;
    customerId?: string;
    subscriptionId?: string;
    productId?: string;
    metadata?: Record<string, any>;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    cancelAtPeriodEnd?: boolean;
  };
  timestamp: string;
}

export interface WebhookTestHeaders {
  'x-dodo-signature': string;
  'x-dodo-timestamp': string;
  'content-type': string;
}

export class WebhookTestUtilities {
  private static readonly TEST_WEBHOOK_SECRET = 'test_whsec_123456789abcdef';

  /**
   * Generate a valid HMAC signature for webhook testing
   */
  static generateWebhookSignature(payload: string, timestamp: string, secret: string = this.TEST_WEBHOOK_SECRET): string {
    const signedPayload = `${timestamp}.${payload}`;
    const signature = crypto
      .createHmac('sha256', secret)
      .update(signedPayload, 'utf8')
      .digest('hex');
    
    return `sha256=${signature}`;
  }

  /**
   * Create mock webhook headers with valid signature
   */
  static createWebhookHeaders(payload: string, timestamp?: string, secret?: string): WebhookTestHeaders {
    const webhookTimestamp = timestamp || Math.floor(Date.now() / 1000).toString();
    const signature = this.generateWebhookSignature(payload, webhookTimestamp, secret);

    return {
      'x-dodo-signature': signature,
      'x-dodo-timestamp': webhookTimestamp,
      'content-type': 'application/json'
    };
  }

  /**
   * Create a mock webhook request for testing
   */
  static createMockWebhookRequest(payload: MockWebhookPayload, options?: {
    invalidSignature?: boolean;
    oldTimestamp?: boolean;
    missingHeaders?: boolean;
    customSecret?: string;
  }): { body: string; headers: Partial<WebhookTestHeaders> } {
    const body = JSON.stringify(payload);
    
    if (options?.missingHeaders) {
      return { body, headers: {} };
    }

    let timestamp = Math.floor(Date.now() / 1000).toString();
    
    if (options?.oldTimestamp) {
      // Create timestamp older than 5 minutes
      timestamp = Math.floor((Date.now() - 6 * 60 * 1000) / 1000).toString();
    }

    let signature: string;
    if (options?.invalidSignature) {
      signature = 'sha256=invalid_signature_123';
    } else {
      signature = this.generateWebhookSignature(body, timestamp, options?.customSecret);
    }

    return {
      body,
      headers: {
        'x-dodo-signature': signature,
        'x-dodo-timestamp': timestamp,
        'content-type': 'application/json'
      }
    };
  }

  /**
   * Create mock payment succeeded payload
   */
  static createPaymentSucceededPayload(overrides?: Partial<MockWebhookPayload['data']>): MockWebhookPayload {
    return {
      type: 'payment.succeeded',
      data: {
        id: 'pay_test_123456789',
        status: 'succeeded',
        amount: 2999, // $29.99
        currency: 'USD',
        customerId: 'cus_test_123456789',
        productId: 'prod_test_123456789',
        metadata: {
          order_id: 'order_123',
          customer_email: 'test@example.com'
        },
        ...overrides
      },
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Create mock payment failed payload
   */
  static createPaymentFailedPayload(overrides?: Partial<MockWebhookPayload['data']>): MockWebhookPayload {
    return {
      type: 'payment.failed',
      data: {
        id: 'pay_test_failed_123',
        status: 'failed',
        amount: 2999,
        currency: 'USD',
        customerId: 'cus_test_123456789',
        productId: 'prod_test_123456789',
        metadata: {
          failure_reason: 'card_declined',
          failure_message: 'Your card was declined'
        },
        ...overrides
      },
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Create mock subscription created payload
   */
  static createSubscriptionCreatedPayload(overrides?: Partial<MockWebhookPayload['data']>): MockWebhookPayload {
    const now = new Date();
    const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    return {
      type: 'subscription.created',
      data: {
        id: 'sub_test_123456789',
        subscriptionId: 'sub_test_123456789',
        status: 'active',
        customerId: 'cus_test_123456789',
        productId: 'prod_test_subscription_123',
        currentPeriodStart: now.toISOString(),
        currentPeriodEnd: nextMonth.toISOString(),
        cancelAtPeriodEnd: false,
        metadata: {
          plan_name: 'Pro Plan',
          billing_interval: 'monthly'
        },
        ...overrides
      },
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Create mock subscription updated payload
   */
  static createSubscriptionUpdatedPayload(overrides?: Partial<MockWebhookPayload['data']>): MockWebhookPayload {
    return {
      type: 'subscription.updated',
      data: {
        id: 'sub_test_123456789',
        subscriptionId: 'sub_test_123456789',
        status: 'active',
        customerId: 'cus_test_123456789',
        productId: 'prod_test_subscription_123',
        cancelAtPeriodEnd: true, // User requested cancellation
        metadata: {
          plan_name: 'Pro Plan',
          cancellation_reason: 'user_requested'
        },
        ...overrides
      },
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Create mock subscription canceled payload
   */
  static createSubscriptionCanceledPayload(overrides?: Partial<MockWebhookPayload['data']>): MockWebhookPayload {
    return {
      type: 'subscription.canceled',
      data: {
        id: 'sub_test_123456789',
        subscriptionId: 'sub_test_123456789',
        status: 'canceled',
        customerId: 'cus_test_123456789',
        productId: 'prod_test_subscription_123',
        cancelAtPeriodEnd: false,
        metadata: {
          plan_name: 'Pro Plan',
          canceled_at: new Date().toISOString()
        },
        ...overrides
      },
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Create mock Supabase client for webhook testing
   */
  static createMockSupabaseClient() {
    const mockClient = {
      from: vi.fn(() => ({
        upsert: vi.fn(() => ({
          select: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({ data: {}, error: null })
          }))
        })),
        insert: vi.fn(() => ({
          select: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({ data: {}, error: null })
          }))
        })),
        update: vi.fn(() => ({
          eq: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({ data: {}, error: null })
            }))
          }))
        })),
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({ data: null, error: null })
          }))
        })),
        delete: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue({ error: null })
        }))
      }))
    };

    return mockClient;
  }

  /**
   * Create mock webhook processor for testing
   */
  static createMockWebhookProcessor() {
    return {
      process: vi.fn().mockResolvedValue({
        success: true,
        message: 'Webhook processed successfully',
        data: {}
      })
    };
  }

  /**
   * Simulate webhook retry scenarios
   */
  static createRetryScenarios() {
    return {
      // Temporary failure followed by success
      temporaryFailure: [
        { success: false, message: 'Temporary database error' },
        { success: false, message: 'Connection timeout' },
        { success: true, message: 'Processed successfully' }
      ],
      
      // Persistent failure
      persistentFailure: [
        { success: false, message: 'Invalid payload' },
        { success: false, message: 'Invalid payload' },
        { success: false, message: 'Invalid payload' }
      ],
      
      // Immediate success
      immediateSuccess: [
        { success: true, message: 'Processed successfully' }
      ]
    };
  }

  /**
   * Create test environment variables
   */
  static setupTestEnvironment() {
    const testEnv = {
      DODO_WEBHOOK_SECRET: this.TEST_WEBHOOK_SECRET,
      SUPABASE_URL: 'https://test-project.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test_service_role_key_123',
      VITE_DODO_PAYMENTS_API_KEY: 'test_pk_123456789',
      VITE_DODO_PAYMENTS_MODE: 'test'
    };

    // Mock environment variables
    Object.entries(testEnv).forEach(([key, value]) => {
      vi.stubEnv(key, value);
    });

    return testEnv;
  }

  /**
   * Create webhook event sequence for testing complex flows
   */
  static createEventSequence(type: 'subscription_lifecycle' | 'payment_retry' | 'plan_change'): MockWebhookPayload[] {
    const baseCustomerId = 'cus_test_sequence_123';
    const baseSubscriptionId = 'sub_test_sequence_123';
    const baseProductId = 'prod_test_basic_123';

    switch (type) {
      case 'subscription_lifecycle':
        return [
          this.createSubscriptionCreatedPayload({
            customerId: baseCustomerId,
            subscriptionId: baseSubscriptionId,
            productId: baseProductId
          }),
          this.createSubscriptionUpdatedPayload({
            customerId: baseCustomerId,
            subscriptionId: baseSubscriptionId,
            productId: baseProductId,
            cancelAtPeriodEnd: true
          }),
          this.createSubscriptionCanceledPayload({
            customerId: baseCustomerId,
            subscriptionId: baseSubscriptionId,
            productId: baseProductId
          })
        ];

      case 'payment_retry':
        return [
          this.createPaymentFailedPayload({
            id: 'pay_test_retry_1',
            customerId: baseCustomerId,
            metadata: { attempt: 1, failure_reason: 'insufficient_funds' }
          }),
          this.createPaymentFailedPayload({
            id: 'pay_test_retry_2',
            customerId: baseCustomerId,
            metadata: { attempt: 2, failure_reason: 'card_declined' }
          }),
          this.createPaymentSucceededPayload({
            id: 'pay_test_retry_3',
            customerId: baseCustomerId,
            metadata: { attempt: 3, payment_method: 'different_card' }
          })
        ];

      case 'plan_change':
        const premiumProductId = 'prod_test_premium_456';
        return [
          this.createSubscriptionCreatedPayload({
            customerId: baseCustomerId,
            subscriptionId: baseSubscriptionId,
            productId: baseProductId,
            metadata: { plan_name: 'Basic Plan' }
          }),
          this.createSubscriptionUpdatedPayload({
            customerId: baseCustomerId,
            subscriptionId: baseSubscriptionId,
            productId: premiumProductId,
            metadata: { 
              plan_name: 'Premium Plan',
              upgrade_type: 'immediate',
              proration_amount: 1500
            }
          })
        ];

      default:
        return [];
    }
  }

  /**
   * Validate webhook signature (for testing signature verification logic)
   */
  static validateSignature(payload: string, signature: string, timestamp: string, secret: string = this.TEST_WEBHOOK_SECRET): boolean {
    const expectedSignature = this.generateWebhookSignature(payload, timestamp, secret);
    return signature === expectedSignature;
  }

  /**
   * Create malformed payloads for negative testing
   */
  static createMalformedPayloads() {
    return {
      missingType: {
        data: { id: 'test_123' },
        timestamp: new Date().toISOString()
      },
      
      invalidType: {
        type: 'invalid.event.type',
        data: { id: 'test_123' },
        timestamp: new Date().toISOString()
      },
      
      missingData: {
        type: 'payment.succeeded',
        timestamp: new Date().toISOString()
      },
      
      missingId: {
        type: 'payment.succeeded',
        data: { status: 'succeeded' },
        timestamp: new Date().toISOString()
      },
      
      missingTimestamp: {
        type: 'payment.succeeded',
        data: { id: 'test_123' }
      },
      
      invalidJson: '{"type": "payment.succeeded", "data": {"id": "test_123"}, invalid}',
      
      emptyPayload: '',
      
      nullPayload: null,
      
      nonObjectPayload: 'not an object'
    };
  }

  /**
   * Create database error scenarios for testing
   */
  static createDatabaseErrorScenarios() {
    return {
      connectionError: {
        error: { message: 'Connection to database failed', code: 'CONNECTION_ERROR' }
      },
      
      constraintViolation: {
        error: { message: 'Unique constraint violation', code: '23505' }
      },
      
      permissionDenied: {
        error: { message: 'Permission denied', code: '42501' }
      },
      
      tableNotFound: {
        error: { message: 'Table does not exist', code: '42P01' }
      },
      
      timeout: {
        error: { message: 'Query timeout', code: 'QUERY_TIMEOUT' }
      }
    };
  }

  /**
   * Clean up test environment
   */
  static cleanupTestEnvironment() {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  }
}

/**
 * Webhook test assertion helpers
 */
export class WebhookTestAssertions {
  /**
   * Assert that a webhook payload is valid
   */
  static assertValidPayload(payload: any): asserts payload is MockWebhookPayload {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Payload must be an object');
    }

    const validTypes = [
      'payment.succeeded',
      'payment.failed',
      'subscription.created',
      'subscription.updated',
      'subscription.canceled'
    ];

    if (!validTypes.includes(payload.type)) {
      throw new Error(`Invalid event type: ${payload.type}`);
    }

    if (!payload.data || typeof payload.data !== 'object') {
      throw new Error('Payload must have a data object');
    }

    if (!payload.data.id || typeof payload.data.id !== 'string') {
      throw new Error('Payload data must have a string id');
    }

    if (!payload.timestamp || typeof payload.timestamp !== 'string') {
      throw new Error('Payload must have a timestamp string');
    }
  }

  /**
   * Assert that webhook headers are valid
   */
  static assertValidHeaders(headers: any): asserts headers is WebhookTestHeaders {
    if (!headers['x-dodo-signature']) {
      throw new Error('Missing x-dodo-signature header');
    }

    if (!headers['x-dodo-timestamp']) {
      throw new Error('Missing x-dodo-timestamp header');
    }

    if (!headers['x-dodo-signature'].startsWith('sha256=')) {
      throw new Error('Invalid signature format');
    }
  }

  /**
   * Assert that database operations were called correctly
   */
  static assertDatabaseOperations(mockClient: any, expectedOperations: {
    table: string;
    operation: 'upsert' | 'insert' | 'update' | 'select' | 'delete';
    data?: any;
  }[]) {
    expectedOperations.forEach(({ table, operation, data }) => {
      expect(mockClient.from).toHaveBeenCalledWith(table);
      
      const tableCall = mockClient.from.mock.calls.find((call: any) => call[0] === table);
      expect(tableCall).toBeDefined();
      
      if (data && (operation === 'upsert' || operation === 'insert' || operation === 'update')) {
        expect(mockClient.from().operation).toHaveBeenCalledWith(
          expect.objectContaining(data)
        );
      }
    });
  }
}

/**
 * Webhook performance testing utilities
 */
export class WebhookPerformanceTestUtils {
  /**
   * Measure webhook processing time
   */
  static async measureProcessingTime<T>(operation: () => Promise<T>): Promise<{ result: T; duration: number }> {
    const startTime = performance.now();
    const result = await operation();
    const endTime = performance.now();
    
    return {
      result,
      duration: endTime - startTime
    };
  }

  /**
   * Create load testing scenario
   */
  static createLoadTestScenario(concurrentRequests: number, payloadType: 'payment' | 'subscription' = 'payment') {
    const payloads = Array(concurrentRequests).fill(null).map((_, index) => {
      if (payloadType === 'payment') {
        return WebhookTestUtilities.createPaymentSucceededPayload({
          id: `pay_load_test_${index}`,
          customerId: `cus_load_test_${index}`
        });
      } else {
        return WebhookTestUtilities.createSubscriptionCreatedPayload({
          id: `sub_load_test_${index}`,
          subscriptionId: `sub_load_test_${index}`,
          customerId: `cus_load_test_${index}`
        });
      }
    });

    return payloads;
  }

  /**
   * Simulate webhook processing under load
   */
  static async simulateLoad(
    processor: any,
    payloads: MockWebhookPayload[],
    options: { maxConcurrency?: number; delayBetweenRequests?: number } = {}
  ) {
    const { maxConcurrency = 10, delayBetweenRequests = 0 } = options;
    const results: Array<{ success: boolean; duration: number; error?: string }> = [];

    // Process payloads in batches
    for (let i = 0; i < payloads.length; i += maxConcurrency) {
      const batch = payloads.slice(i, i + maxConcurrency);
      
      const batchPromises = batch.map(async (payload) => {
        try {
          const { result, duration } = await this.measureProcessingTime(() => 
            processor.process(payload)
          );
          
          return {
            success: result.success,
            duration,
            error: result.success ? undefined : result.message
          };
        } catch (error) {
          return {
            success: false,
            duration: 0,
            error: error instanceof Error ? error.message : 'Unknown error'
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // Add delay between batches if specified
      if (delayBetweenRequests > 0 && i + maxConcurrency < payloads.length) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenRequests));
      }
    }

    return {
      totalRequests: payloads.length,
      successfulRequests: results.filter(r => r.success).length,
      failedRequests: results.filter(r => !r.success).length,
      averageProcessingTime: results.reduce((sum, r) => sum + r.duration, 0) / results.length,
      maxProcessingTime: Math.max(...results.map(r => r.duration)),
      minProcessingTime: Math.min(...results.map(r => r.duration)),
      errors: results.filter(r => !r.success).map(r => r.error)
    };
  }
}
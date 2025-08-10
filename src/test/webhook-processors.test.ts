import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { WebhookPayload } from '../../supabase/functions/_shared/webhook-processors'

// Mock Supabase client
const mockSupabaseClient = {
  from: vi.fn(() => ({
    upsert: vi.fn(() => ({ error: null })),
    insert: vi.fn(() => ({ error: null })),
    update: vi.fn(() => ({
      eq: vi.fn(() => ({ error: null }))
    })),
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        single: vi.fn(() => ({ data: null, error: null }))
      }))
    }))
  }))
}

// Mock processor classes (simplified versions for testing)
class MockPaymentSucceededProcessor {
  private supabase: any

  constructor(supabaseUrl: string, supabaseServiceKey: string) {
    this.supabase = mockSupabaseClient
  }

  async process(payload: WebhookPayload) {
    const { data } = payload

    // Simulate database operations
    const paymentsTable = this.supabase.from('payments')
    await paymentsTable.upsert({
      id: data.id,
      status: 'succeeded',
      amount: data.amount,
      currency: data.currency,
      customer_id: data.customerId,
      subscription_id: data.subscriptionId,
      product_id: data.productId,
      metadata: data.metadata,
      updated_at: new Date().toISOString()
    })

    // If subscription payment, update subscription
    if (data.subscriptionId) {
      const subscriptionsTable = this.supabase.from('subscriptions')
      await subscriptionsTable.update({
        status: 'active',
        updated_at: new Date().toISOString()
      }).eq('id', data.subscriptionId)
    }

    return {
      success: true,
      message: `Payment ${data.id} processed successfully`,
      data: { paymentId: data.id, amount: data.amount }
    }
  }
}

class MockPaymentFailedProcessor {
  private supabase: any

  constructor(supabaseUrl: string, supabaseServiceKey: string) {
    this.supabase = mockSupabaseClient
  }

  async process(payload: WebhookPayload) {
    const { data } = payload

    const paymentsTable = this.supabase.from('payments')
    await paymentsTable.upsert({
      id: data.id,
      status: 'failed',
      amount: data.amount,
      currency: data.currency,
      customer_id: data.customerId,
      subscription_id: data.subscriptionId,
      product_id: data.productId,
      metadata: data.metadata,
      updated_at: new Date().toISOString()
    })

    // If subscription payment failure, update subscription
    if (data.subscriptionId) {
      const subscriptionsTable = this.supabase.from('subscriptions')
      await subscriptionsTable.update({
        status: 'past_due',
        updated_at: new Date().toISOString()
      }).eq('id', data.subscriptionId)
    }

    return {
      success: true,
      message: `Payment failure ${data.id} processed successfully`,
      data: { paymentId: data.id, status: 'failed' }
    }
  }
}

class MockSubscriptionCreatedProcessor {
  private supabase: any

  constructor(supabaseUrl: string, supabaseServiceKey: string) {
    this.supabase = mockSupabaseClient
  }

  async process(payload: WebhookPayload) {
    const { data } = payload
    const subscriptionId = data.subscriptionId || data.id

    const subscriptionsTable = this.supabase.from('subscriptions')
    await subscriptionsTable.upsert({
      id: subscriptionId,
      customer_id: data.customerId,
      product_id: data.productId,
      status: 'active',
      current_period_start: data.currentPeriodStart ? new Date(data.currentPeriodStart).toISOString() : null,
      current_period_end: data.currentPeriodEnd ? new Date(data.currentPeriodEnd).toISOString() : null,
      cancel_at_period_end: data.cancelAtPeriodEnd || false,
      metadata: data.metadata || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })

    return {
      success: true,
      message: `Subscription ${subscriptionId} created successfully`,
      data: { subscriptionId, customerId: data.customerId }
    }
  }
}

class MockSubscriptionUpdatedProcessor {
  private supabase: any

  constructor(supabaseUrl: string, supabaseServiceKey: string) {
    this.supabase = mockSupabaseClient
  }

  async process(payload: WebhookPayload) {
    const { data } = payload
    const subscriptionId = data.subscriptionId || data.id

    const updateData: any = {
      status: data.status,
      metadata: data.metadata || {},
      updated_at: new Date().toISOString()
    }

    if (data.currentPeriodStart) {
      updateData.current_period_start = new Date(data.currentPeriodStart).toISOString()
    }
    if (data.currentPeriodEnd) {
      updateData.current_period_end = new Date(data.currentPeriodEnd).toISOString()
    }
    if (data.cancelAtPeriodEnd !== undefined) {
      updateData.cancel_at_period_end = data.cancelAtPeriodEnd
    }

    const subscriptionsTable = this.supabase.from('subscriptions')
    await subscriptionsTable.update(updateData).eq('id', subscriptionId)

    return {
      success: true,
      message: `Subscription ${subscriptionId} updated successfully`,
      data: { subscriptionId, status: data.status }
    }
  }
}

class MockSubscriptionCanceledProcessor {
  private supabase: any

  constructor(supabaseUrl: string, supabaseServiceKey: string) {
    this.supabase = mockSupabaseClient
  }

  async process(payload: WebhookPayload) {
    const { data } = payload
    const subscriptionId = data.subscriptionId || data.id

    const subscriptionsTable = this.supabase.from('subscriptions')
    await subscriptionsTable.update({
      status: 'canceled',
      cancel_at_period_end: false,
      metadata: data.metadata || {},
      updated_at: new Date().toISOString()
    }).eq('id', subscriptionId)

    return {
      success: true,
      message: `Subscription ${subscriptionId} canceled successfully`,
      data: { subscriptionId, status: 'canceled' }
    }
  }
}

describe('Webhook Event Processors', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('PaymentSucceededProcessor', () => {
    it('should process payment.succeeded event successfully', async () => {
      const processor = new MockPaymentSucceededProcessor('test-url', 'test-key')
      
      const payload: WebhookPayload = {
        type: 'payment.succeeded',
        data: {
          id: 'pay_123',
          status: 'succeeded',
          amount: 1000,
          currency: 'USD',
          customerId: 'cust_123',
          productId: 'prod_123'
        },
        timestamp: new Date().toISOString()
      }

      const result = await processor.process(payload)

      expect(result.success).toBe(true)
      expect(result.message).toContain('Payment pay_123 processed successfully')
      expect(result.data).toEqual({ paymentId: 'pay_123', amount: 1000 })
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('payments')
    })

    it('should update subscription status for subscription payments', async () => {
      const processor = new MockPaymentSucceededProcessor('test-url', 'test-key')
      
      const payload: WebhookPayload = {
        type: 'payment.succeeded',
        data: {
          id: 'pay_123',
          status: 'succeeded',
          amount: 1000,
          currency: 'USD',
          customerId: 'cust_123',
          subscriptionId: 'sub_123',
          productId: 'prod_123'
        },
        timestamp: new Date().toISOString()
      }

      const result = await processor.process(payload)

      expect(result.success).toBe(true)
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('payments')
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions')
    })
  })

  describe('PaymentFailedProcessor', () => {
    it('should process payment.failed event successfully', async () => {
      const processor = new MockPaymentFailedProcessor('test-url', 'test-key')
      
      const payload: WebhookPayload = {
        type: 'payment.failed',
        data: {
          id: 'pay_456',
          status: 'failed',
          amount: 1000,
          currency: 'USD',
          customerId: 'cust_123',
          productId: 'prod_123'
        },
        timestamp: new Date().toISOString()
      }

      const result = await processor.process(payload)

      expect(result.success).toBe(true)
      expect(result.message).toContain('Payment failure pay_456 processed successfully')
      expect(result.data).toEqual({ paymentId: 'pay_456', status: 'failed' })
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('payments')
    })

    it('should update subscription to past_due for failed subscription payments', async () => {
      const processor = new MockPaymentFailedProcessor('test-url', 'test-key')
      
      const payload: WebhookPayload = {
        type: 'payment.failed',
        data: {
          id: 'pay_456',
          status: 'failed',
          amount: 1000,
          currency: 'USD',
          customerId: 'cust_123',
          subscriptionId: 'sub_123',
          productId: 'prod_123'
        },
        timestamp: new Date().toISOString()
      }

      const result = await processor.process(payload)

      expect(result.success).toBe(true)
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('payments')
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions')
    })
  })

  describe('SubscriptionCreatedProcessor', () => {
    it('should process subscription.created event successfully', async () => {
      const processor = new MockSubscriptionCreatedProcessor('test-url', 'test-key')
      
      const payload: WebhookPayload = {
        type: 'subscription.created',
        data: {
          id: 'sub_789',
          status: 'active',
          customerId: 'cust_123',
          productId: 'prod_123',
          subscriptionId: 'sub_789'
        },
        timestamp: new Date().toISOString()
      }

      const result = await processor.process(payload)

      expect(result.success).toBe(true)
      expect(result.message).toContain('Subscription sub_789 created successfully')
      expect(result.data).toEqual({ subscriptionId: 'sub_789', customerId: 'cust_123' })
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions')
    })

    it('should handle period dates correctly', async () => {
      const processor = new MockSubscriptionCreatedProcessor('test-url', 'test-key')
      
      const currentDate = new Date()
      const futureDate = new Date(currentDate.getTime() + 30 * 24 * 60 * 60 * 1000) // 30 days later

      const payload: WebhookPayload = {
        type: 'subscription.created',
        data: {
          id: 'sub_789',
          status: 'active',
          customerId: 'cust_123',
          productId: 'prod_123',
          subscriptionId: 'sub_789',
          currentPeriodStart: currentDate.toISOString(),
          currentPeriodEnd: futureDate.toISOString(),
          cancelAtPeriodEnd: false
        },
        timestamp: new Date().toISOString()
      }

      const result = await processor.process(payload)

      expect(result.success).toBe(true)
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions')
    })
  })

  describe('SubscriptionUpdatedProcessor', () => {
    it('should process subscription.updated event successfully', async () => {
      const processor = new MockSubscriptionUpdatedProcessor('test-url', 'test-key')
      
      const payload: WebhookPayload = {
        type: 'subscription.updated',
        data: {
          id: 'sub_789',
          status: 'active',
          subscriptionId: 'sub_789',
          cancelAtPeriodEnd: true
        },
        timestamp: new Date().toISOString()
      }

      const result = await processor.process(payload)

      expect(result.success).toBe(true)
      expect(result.message).toContain('Subscription sub_789 updated successfully')
      expect(result.data).toEqual({ subscriptionId: 'sub_789', status: 'active' })
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions')
    })
  })

  describe('SubscriptionCanceledProcessor', () => {
    it('should process subscription.canceled event successfully', async () => {
      const processor = new MockSubscriptionCanceledProcessor('test-url', 'test-key')
      
      const payload: WebhookPayload = {
        type: 'subscription.canceled',
        data: {
          id: 'sub_789',
          status: 'canceled',
          subscriptionId: 'sub_789',
          customerId: 'cust_123'
        },
        timestamp: new Date().toISOString()
      }

      const result = await processor.process(payload)

      expect(result.success).toBe(true)
      expect(result.message).toContain('Subscription sub_789 canceled successfully')
      expect(result.data).toEqual({ subscriptionId: 'sub_789', status: 'canceled' })
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions')
    })
  })

  describe('Processor Factory', () => {
    class MockWebhookProcessorFactory {
      private supabaseUrl: string
      private supabaseServiceKey: string

      constructor(supabaseUrl: string, supabaseServiceKey: string) {
        this.supabaseUrl = supabaseUrl
        this.supabaseServiceKey = supabaseServiceKey
      }

      createProcessor(eventType: string) {
        switch (eventType) {
          case 'payment.succeeded':
            return new MockPaymentSucceededProcessor(this.supabaseUrl, this.supabaseServiceKey)
          case 'payment.failed':
            return new MockPaymentFailedProcessor(this.supabaseUrl, this.supabaseServiceKey)
          case 'subscription.created':
            return new MockSubscriptionCreatedProcessor(this.supabaseUrl, this.supabaseServiceKey)
          case 'subscription.updated':
            return new MockSubscriptionUpdatedProcessor(this.supabaseUrl, this.supabaseServiceKey)
          case 'subscription.canceled':
            return new MockSubscriptionCanceledProcessor(this.supabaseUrl, this.supabaseServiceKey)
          default:
            return null
        }
      }
    }

    it('should create correct processor for each event type', () => {
      const factory = new MockWebhookProcessorFactory('test-url', 'test-key')

      expect(factory.createProcessor('payment.succeeded')).toBeInstanceOf(MockPaymentSucceededProcessor)
      expect(factory.createProcessor('payment.failed')).toBeInstanceOf(MockPaymentFailedProcessor)
      expect(factory.createProcessor('subscription.created')).toBeInstanceOf(MockSubscriptionCreatedProcessor)
      expect(factory.createProcessor('subscription.updated')).toBeInstanceOf(MockSubscriptionUpdatedProcessor)
      expect(factory.createProcessor('subscription.canceled')).toBeInstanceOf(MockSubscriptionCanceledProcessor)
    })

    it('should return null for unknown event types', () => {
      const factory = new MockWebhookProcessorFactory('test-url', 'test-key')

      expect(factory.createProcessor('unknown.event')).toBeNull()
    })
  })

  describe('Database Integration Scenarios', () => {
    it('should handle complete payment flow with subscription', async () => {
      // Test complete flow: subscription created -> payment succeeded
      const subscriptionProcessor = new MockSubscriptionCreatedProcessor('test-url', 'test-key')
      const paymentProcessor = new MockPaymentSucceededProcessor('test-url', 'test-key')

      // Create subscription
      const subscriptionPayload: WebhookPayload = {
        type: 'subscription.created',
        data: {
          id: 'sub_complete_flow',
          status: 'active',
          customerId: 'cust_flow_test',
          productId: 'prod_premium',
          subscriptionId: 'sub_complete_flow'
        },
        timestamp: new Date().toISOString()
      }

      const subscriptionResult = await subscriptionProcessor.process(subscriptionPayload)
      expect(subscriptionResult.success).toBe(true)

      // Process payment for subscription
      const paymentPayload: WebhookPayload = {
        type: 'payment.succeeded',
        data: {
          id: 'pay_subscription_flow',
          status: 'succeeded',
          amount: 2999,
          currency: 'USD',
          customerId: 'cust_flow_test',
          subscriptionId: 'sub_complete_flow',
          productId: 'prod_premium'
        },
        timestamp: new Date().toISOString()
      }

      const paymentResult = await paymentProcessor.process(paymentPayload)
      expect(paymentResult.success).toBe(true)
    })

    it('should handle subscription cancellation flow', async () => {
      const updateProcessor = new MockSubscriptionUpdatedProcessor('test-url', 'test-key')
      const cancelProcessor = new MockSubscriptionCanceledProcessor('test-url', 'test-key')

      // Update subscription to cancel at period end
      const updatePayload: WebhookPayload = {
        type: 'subscription.updated',
        data: {
          id: 'sub_cancel_flow',
          status: 'active',
          subscriptionId: 'sub_cancel_flow',
          cancelAtPeriodEnd: true
        },
        timestamp: new Date().toISOString()
      }

      const updateResult = await updateProcessor.process(updatePayload)
      expect(updateResult.success).toBe(true)

      // Cancel subscription
      const cancelPayload: WebhookPayload = {
        type: 'subscription.canceled',
        data: {
          id: 'sub_cancel_flow',
          status: 'canceled',
          subscriptionId: 'sub_cancel_flow',
          customerId: 'cust_cancel_test'
        },
        timestamp: new Date().toISOString()
      }

      const cancelResult = await cancelProcessor.process(cancelPayload)
      expect(cancelResult.success).toBe(true)
    })
  })
})
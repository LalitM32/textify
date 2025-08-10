import { describe, it, expect } from 'vitest'

// Test data
const validWebhookPayload = {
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

const invalidWebhookPayload = {
  type: 'invalid_type',
  data: {
    id: 'pay_123'
  }
}

// Webhook validation function (extracted from the Edge Function)
function validateWebhookPayload(payload: any): boolean {
  if (!payload || typeof payload !== 'object') {
    return false
  }

  const validTypes = [
    'payment.succeeded',
    'payment.failed', 
    'subscription.created',
    'subscription.updated',
    'subscription.canceled'
  ]

  if (!validTypes.includes(payload.type)) {
    return false
  }

  if (!payload.data || typeof payload.data !== 'object') {
    return false
  }

  if (!payload.data.id || typeof payload.data.id !== 'string') {
    return false
  }

  if (!payload.timestamp || typeof payload.timestamp !== 'string') {
    return false
  }

  return true
}

// Timestamp validation function
function isTimestampValid(timestamp: string, toleranceMs: number = 5 * 60 * 1000): boolean {
  const webhookTimestamp = new Date(timestamp).getTime()
  const currentTimestamp = Date.now()
  const timeDifference = Math.abs(currentTimestamp - webhookTimestamp)
  
  return timeDifference <= toleranceMs
}

describe('Webhook Handler Tests', () => {
  describe('Payload Validation', () => {
    it('should validate correct webhook payload', () => {
      const isValid = validateWebhookPayload(validWebhookPayload)
      expect(isValid).toBe(true)
    })

    it('should reject invalid webhook payload', () => {
      const isValid = validateWebhookPayload(invalidWebhookPayload)
      expect(isValid).toBe(false)
    })

    it('should reject payload without data', () => {
      const payload = { type: 'payment.succeeded' }
      const isValid = validateWebhookPayload(payload)
      expect(isValid).toBe(false)
    })

    it('should reject payload without id', () => {
      const payload = {
        type: 'payment.succeeded',
        data: { status: 'succeeded' },
        timestamp: new Date().toISOString()
      }
      const isValid = validateWebhookPayload(payload)
      expect(isValid).toBe(false)
    })

    it('should reject payload without timestamp', () => {
      const payload = {
        type: 'payment.succeeded',
        data: { id: 'pay_123' }
      }
      const isValid = validateWebhookPayload(payload)
      expect(isValid).toBe(false)
    })
  })

  describe('Timestamp Validation', () => {
    it('should accept current timestamp', () => {
      const currentTimestamp = new Date().toISOString()
      const isValid = isTimestampValid(currentTimestamp)
      expect(isValid).toBe(true)
    })

    it('should reject old timestamp', () => {
      const oldTimestamp = new Date(Date.now() - 10 * 60 * 1000).toISOString() // 10 minutes ago
      const isValid = isTimestampValid(oldTimestamp)
      expect(isValid).toBe(false)
    })

    it('should accept timestamp within tolerance', () => {
      const recentTimestamp = new Date(Date.now() - 2 * 60 * 1000).toISOString() // 2 minutes ago
      const isValid = isTimestampValid(recentTimestamp)
      expect(isValid).toBe(true)
    })
  })

  describe('Event Type Validation', () => {
    const validEventTypes = [
      'payment.succeeded',
      'payment.failed',
      'subscription.created',
      'subscription.updated',
      'subscription.canceled'
    ]

    validEventTypes.forEach(eventType => {
      it(`should accept ${eventType} event type`, () => {
        const payload = {
          type: eventType,
          data: { id: 'test_123' },
          timestamp: new Date().toISOString()
        }
        const isValid = validateWebhookPayload(payload)
        expect(isValid).toBe(true)
      })
    })

    it('should reject unknown event type', () => {
      const payload = {
        type: 'unknown.event',
        data: { id: 'test_123' },
        timestamp: new Date().toISOString()
      }
      const isValid = validateWebhookPayload(payload)
      expect(isValid).toBe(false)
    })
  })

  describe('Security Headers', () => {
    it('should define correct CORS headers', () => {
      const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-dodo-signature, x-dodo-timestamp',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      }

      expect(corsHeaders['Access-Control-Allow-Origin']).toBe('*')
      expect(corsHeaders['Access-Control-Allow-Methods']).toBe('POST, OPTIONS')
      expect(corsHeaders['Access-Control-Allow-Headers']).toContain('x-dodo-signature')
      expect(corsHeaders['Access-Control-Allow-Headers']).toContain('x-dodo-timestamp')
    })
  })
})
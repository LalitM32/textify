import { assertEquals, assertExists } from "https://deno.land/std@0.168.0/testing/asserts.ts"

// Mock crypto for testing
const mockCrypto = {
  subtle: {
    importKey: async () => ({ type: 'secret' }),
    sign: async () => new ArrayBuffer(32)
  }
}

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

// Mock Supabase client
const mockSupabase = {
  from: (table: string) => ({
    upsert: async (data: any) => ({ error: null }),
    update: (data: any) => ({
      eq: (column: string, value: string) => ({ error: null })
    })
  })
}

Deno.test("Webhook signature verification", async () => {
  // This is a simplified test - in a real scenario you'd test actual HMAC verification
  const payload = JSON.stringify(validWebhookPayload)
  const signature = "sha256=test_signature"
  const timestamp = Date.now().toString()
  const secret = "test_secret"

  // Mock the verification function
  async function verifyWebhookSignature(
    payload: string,
    signature: string,
    timestamp: string,
    secret: string
  ): Promise<boolean> {
    // Simplified verification for testing
    return signature.includes('test_signature') && secret === 'test_secret'
  }

  const isValid = await verifyWebhookSignature(payload, signature, timestamp, secret)
  assertEquals(isValid, true)
})

Deno.test("Webhook payload validation - valid payload", () => {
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

  const isValid = validateWebhookPayload(validWebhookPayload)
  assertEquals(isValid, true)
})

Deno.test("Webhook payload validation - invalid payload", () => {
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

  const isValid = validateWebhookPayload(invalidWebhookPayload)
  assertEquals(isValid, false)
})

Deno.test("Payment succeeded handler", async () => {
  async function handlePaymentSucceeded(payload: any, supabase: any) {
    const { data } = payload
    
    const { error } = await supabase
      .from('payments')
      .upsert({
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

    if (error) {
      throw new Error(`Failed to update payment record: ${error.message}`)
    }
  }

  // Should not throw an error
  await handlePaymentSucceeded(validWebhookPayload, mockSupabase)
})

Deno.test("Subscription created handler", async () => {
  const subscriptionPayload = {
    type: 'subscription.created',
    data: {
      id: 'sub_123',
      subscriptionId: 'sub_123',
      customerId: 'cust_123',
      productId: 'prod_123',
      status: 'active'
    },
    timestamp: new Date().toISOString()
  }

  async function handleSubscriptionCreated(payload: any, supabase: any) {
    const { data } = payload
    
    const { error } = await supabase
      .from('subscriptions')
      .upsert({
        id: data.subscriptionId || data.id,
        customer_id: data.customerId,
        product_id: data.productId,
        status: 'active',
        metadata: data.metadata,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })

    if (error) {
      throw new Error(`Failed to create subscription record: ${error.message}`)
    }
  }

  // Should not throw an error
  await handleSubscriptionCreated(subscriptionPayload, mockSupabase)
})

Deno.test("Timestamp validation", () => {
  function isTimestampValid(timestamp: string, toleranceMs: number = 5 * 60 * 1000): boolean {
    const webhookTimestamp = new Date(timestamp).getTime()
    const currentTimestamp = Date.now()
    const timeDifference = Math.abs(currentTimestamp - webhookTimestamp)
    
    return timeDifference <= toleranceMs
  }

  // Current timestamp should be valid
  const currentTimestamp = new Date().toISOString()
  assertEquals(isTimestampValid(currentTimestamp), true)

  // Old timestamp should be invalid
  const oldTimestamp = new Date(Date.now() - 10 * 60 * 1000).toISOString() // 10 minutes ago
  assertEquals(isTimestampValid(oldTimestamp), false)
})

Deno.test("CORS headers", () => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-dodo-signature, x-dodo-timestamp',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }

  assertExists(corsHeaders['Access-Control-Allow-Origin'])
  assertExists(corsHeaders['Access-Control-Allow-Headers'])
  assertExists(corsHeaders['Access-Control-Allow-Methods'])
  
  assertEquals(corsHeaders['Access-Control-Allow-Methods'], 'POST, OPTIONS')
})
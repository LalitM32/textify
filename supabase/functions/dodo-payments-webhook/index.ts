import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { WebhookProcessorFactory, WebhookPayload } from '../_shared/webhook-processors.ts'

interface WebhookHeaders {
  'x-dodo-signature': string
  'x-dodo-timestamp': string
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-dodo-signature, x-dodo-timestamp',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

async function verifyWebhookSignature(
  payload: string,
  signature: string,
  timestamp: string,
  secret: string
): Promise<boolean> {
  try {
    // Create the signed payload string
    const signedPayload = `${timestamp}.${payload}`
    
    // Create HMAC signature
    const encoder = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    )
    
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(signedPayload))
    const computedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
    
    // Compare signatures (remove 'sha256=' prefix if present)
    const receivedSignature = signature.replace('sha256=', '')
    
    return computedSignature === receivedSignature
  } catch (error) {
    console.error('Signature verification error:', error)
    return false
  }
}

function validateWebhookPayload(payload: any): payload is WebhookPayload {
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

async function processWebhookEvent(payload: WebhookPayload, supabaseUrl: string, supabaseServiceKey: string) {
  console.log(`Processing webhook event: ${payload.type}`, payload.data)

  try {
    const processorFactory = new WebhookProcessorFactory(supabaseUrl, supabaseServiceKey)
    const processor = processorFactory.createProcessor(payload.type)

    if (!processor) {
      throw new Error(`No processor found for event type: ${payload.type}`)
    }

    const result = await processor.process(payload)

    if (!result.success) {
      throw new Error(result.message)
    }

    console.log(`Successfully processed ${payload.type}:`, result.message)
    return result
  } catch (error) {
    console.error(`Error processing webhook event ${payload.type}:`, error)
    throw error
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Only allow POST requests
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { 
      status: 405, 
      headers: corsHeaders 
    })
  }

  try {
    // Get environment variables
    const webhookSecret = Deno.env.get('DODO_WEBHOOK_SECRET')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!webhookSecret) {
      console.error('DODO_WEBHOOK_SECRET not configured')
      return new Response('Webhook secret not configured', { 
        status: 500, 
        headers: corsHeaders 
      })
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Supabase configuration missing')
      return new Response('Database configuration missing', { 
        status: 500, 
        headers: corsHeaders 
      })
    }

    // Get webhook headers
    const signature = req.headers.get('x-dodo-signature')
    const timestamp = req.headers.get('x-dodo-timestamp')

    if (!signature || !timestamp) {
      console.error('Missing webhook signature or timestamp')
      return new Response('Missing required headers', { 
        status: 400, 
        headers: corsHeaders 
      })
    }

    // Get request body
    const body = await req.text()
    
    // Verify webhook signature
    const isValidSignature = await verifyWebhookSignature(
      body,
      signature,
      timestamp,
      webhookSecret
    )

    if (!isValidSignature) {
      console.error('Invalid webhook signature')
      return new Response('Invalid signature', { 
        status: 401, 
        headers: corsHeaders 
      })
    }

    // Parse and validate payload
    let payload: WebhookPayload
    try {
      payload = JSON.parse(body)
    } catch (error) {
      console.error('Invalid JSON payload:', error)
      return new Response('Invalid JSON payload', { 
        status: 400, 
        headers: corsHeaders 
      })
    }

    if (!validateWebhookPayload(payload)) {
      console.error('Invalid webhook payload structure:', payload)
      return new Response('Invalid payload structure', { 
        status: 400, 
        headers: corsHeaders 
      })
    }

    // Check timestamp to prevent replay attacks (5 minute tolerance)
    const webhookTimestamp = new Date(timestamp).getTime()
    const currentTimestamp = Date.now()
    const timeDifference = Math.abs(currentTimestamp - webhookTimestamp)
    
    if (timeDifference > 5 * 60 * 1000) { // 5 minutes
      console.error('Webhook timestamp too old')
      return new Response('Request timestamp too old', { 
        status: 400, 
        headers: corsHeaders 
      })
    }

    // Process the webhook event
    await processWebhookEvent(payload, supabaseUrl, supabaseServiceKey)

    return new Response('Webhook processed successfully', {
      status: 200,
      headers: corsHeaders
    })

  } catch (error) {
    console.error('Webhook processing error:', error)
    return new Response('Internal server error', {
      status: 500,
      headers: corsHeaders
    })
  }
})
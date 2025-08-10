import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export interface WebhookPayload {
  type: 'payment.succeeded' | 'payment.failed' | 'subscription.created' | 'subscription.updated' | 'subscription.canceled'
  data: {
    id: string
    status: string
    amount?: number
    currency?: string
    customerId?: string
    subscriptionId?: string
    productId?: string
    metadata?: Record<string, any>
    currentPeriodStart?: string
    currentPeriodEnd?: string
    cancelAtPeriodEnd?: boolean
  }
  timestamp: string
}

export interface ProcessorResult {
  success: boolean
  message: string
  data?: any
}

export abstract class BaseWebhookProcessor {
  protected supabase: any

  constructor(supabaseUrl: string, supabaseServiceKey: string) {
    this.supabase = createClient(supabaseUrl, supabaseServiceKey)
  }

  abstract process(payload: WebhookPayload): Promise<ProcessorResult>

  protected async logEvent(eventType: string, eventId: string, status: 'success' | 'error', details?: any) {
    try {
      await this.supabase
        .from('webhook_events')
        .insert({
          event_type: eventType,
          event_id: eventId,
          status,
          details,
          processed_at: new Date().toISOString()
        })
    } catch (error) {
      console.error('Failed to log webhook event:', error)
    }
  }
}

export class PaymentSucceededProcessor extends BaseWebhookProcessor {
  async process(payload: WebhookPayload): Promise<ProcessorResult> {
    try {
      const { data } = payload

      // Update or insert payment record
      const { error: paymentError } = await this.supabase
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

      if (paymentError) {
        throw new Error(`Failed to update payment record: ${paymentError.message}`)
      }

      // If this is a subscription payment, update subscription status
      if (data.subscriptionId) {
        const { error: subscriptionError } = await this.supabase
          .from('subscriptions')
          .update({
            status: 'active',
            updated_at: new Date().toISOString()
          })
          .eq('id', data.subscriptionId)

        if (subscriptionError) {
          console.warn(`Failed to update subscription status: ${subscriptionError.message}`)
        }
      }

      // Create or update customer record if customer ID is provided
      if (data.customerId) {
        await this.ensureCustomerExists(data.customerId, data.metadata)
      }

      await this.logEvent('payment.succeeded', data.id, 'success', { amount: data.amount, currency: data.currency })

      return {
        success: true,
        message: `Payment ${data.id} processed successfully`,
        data: { paymentId: data.id, amount: data.amount }
      }
    } catch (error) {
      await this.logEvent('payment.succeeded', payload.data.id, 'error', { error: error.message })
      return {
        success: false,
        message: `Failed to process payment.succeeded: ${error.message}`
      }
    }
  }

  private async ensureCustomerExists(customerId: string, metadata?: Record<string, any>) {
    try {
      const { data: existingCustomer } = await this.supabase
        .from('customers')
        .select('id')
        .eq('id', customerId)
        .single()

      if (!existingCustomer) {
        // Extract email from metadata or use a placeholder
        const email = metadata?.email || `${customerId}@placeholder.com`
        const name = metadata?.name || metadata?.customer_name

        await this.supabase
          .from('customers')
          .insert({
            id: customerId,
            email,
            name,
            metadata: metadata || {},
            created_at: new Date().toISOString()
          })
      }
    } catch (error) {
      console.warn(`Failed to ensure customer exists: ${error.message}`)
    }
  }
}

export class PaymentFailedProcessor extends BaseWebhookProcessor {
  async process(payload: WebhookPayload): Promise<ProcessorResult> {
    try {
      const { data } = payload

      // Update payment record with failed status
      const { error: paymentError } = await this.supabase
        .from('payments')
        .upsert({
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

      if (paymentError) {
        throw new Error(`Failed to update payment record: ${paymentError.message}`)
      }

      // If this is a subscription payment failure, update subscription status
      if (data.subscriptionId) {
        const { error: subscriptionError } = await this.supabase
          .from('subscriptions')
          .update({
            status: 'past_due',
            updated_at: new Date().toISOString()
          })
          .eq('id', data.subscriptionId)

        if (subscriptionError) {
          console.warn(`Failed to update subscription status: ${subscriptionError.message}`)
        }
      }

      await this.logEvent('payment.failed', data.id, 'success', { 
        amount: data.amount, 
        currency: data.currency,
        reason: data.metadata?.failure_reason 
      })

      return {
        success: true,
        message: `Payment failure ${data.id} processed successfully`,
        data: { paymentId: data.id, status: 'failed' }
      }
    } catch (error) {
      await this.logEvent('payment.failed', payload.data.id, 'error', { error: error.message })
      return {
        success: false,
        message: `Failed to process payment.failed: ${error.message}`
      }
    }
  }
}

export class SubscriptionCreatedProcessor extends BaseWebhookProcessor {
  async process(payload: WebhookPayload): Promise<ProcessorResult> {
    try {
      const { data } = payload
      const subscriptionId = data.subscriptionId || data.id

      // Create new subscription record
      const { error: subscriptionError } = await this.supabase
        .from('subscriptions')
        .upsert({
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

      if (subscriptionError) {
        throw new Error(`Failed to create subscription record: ${subscriptionError.message}`)
      }

      // Ensure customer exists
      if (data.customerId) {
        await this.ensureCustomerExists(data.customerId, data.metadata)
      }

      await this.logEvent('subscription.created', subscriptionId, 'success', { 
        customerId: data.customerId,
        productId: data.productId 
      })

      return {
        success: true,
        message: `Subscription ${subscriptionId} created successfully`,
        data: { subscriptionId, customerId: data.customerId }
      }
    } catch (error) {
      const subscriptionId = payload.data.subscriptionId || payload.data.id
      await this.logEvent('subscription.created', subscriptionId, 'error', { error: error.message })
      return {
        success: false,
        message: `Failed to process subscription.created: ${error.message}`
      }
    }
  }

  private async ensureCustomerExists(customerId: string, metadata?: Record<string, any>) {
    try {
      const { data: existingCustomer } = await this.supabase
        .from('customers')
        .select('id')
        .eq('id', customerId)
        .single()

      if (!existingCustomer) {
        const email = metadata?.email || `${customerId}@placeholder.com`
        const name = metadata?.name || metadata?.customer_name

        await this.supabase
          .from('customers')
          .insert({
            id: customerId,
            email,
            name,
            metadata: metadata || {},
            created_at: new Date().toISOString()
          })
      }
    } catch (error) {
      console.warn(`Failed to ensure customer exists: ${error.message}`)
    }
  }
}

export class SubscriptionUpdatedProcessor extends BaseWebhookProcessor {
  async process(payload: WebhookPayload): Promise<ProcessorResult> {
    try {
      const { data } = payload
      const subscriptionId = data.subscriptionId || data.id

      // Update existing subscription record
      const updateData: any = {
        status: data.status,
        metadata: data.metadata || {},
        updated_at: new Date().toISOString()
      }

      // Add period dates if provided
      if (data.currentPeriodStart) {
        updateData.current_period_start = new Date(data.currentPeriodStart).toISOString()
      }
      if (data.currentPeriodEnd) {
        updateData.current_period_end = new Date(data.currentPeriodEnd).toISOString()
      }
      if (data.cancelAtPeriodEnd !== undefined) {
        updateData.cancel_at_period_end = data.cancelAtPeriodEnd
      }

      const { error: subscriptionError } = await this.supabase
        .from('subscriptions')
        .update(updateData)
        .eq('id', subscriptionId)

      if (subscriptionError) {
        throw new Error(`Failed to update subscription record: ${subscriptionError.message}`)
      }

      await this.logEvent('subscription.updated', subscriptionId, 'success', { 
        status: data.status,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd 
      })

      return {
        success: true,
        message: `Subscription ${subscriptionId} updated successfully`,
        data: { subscriptionId, status: data.status }
      }
    } catch (error) {
      const subscriptionId = payload.data.subscriptionId || payload.data.id
      await this.logEvent('subscription.updated', subscriptionId, 'error', { error: error.message })
      return {
        success: false,
        message: `Failed to process subscription.updated: ${error.message}`
      }
    }
  }
}

export class SubscriptionCanceledProcessor extends BaseWebhookProcessor {
  async process(payload: WebhookPayload): Promise<ProcessorResult> {
    try {
      const { data } = payload
      const subscriptionId = data.subscriptionId || data.id

      // Update subscription status to canceled
      const { error: subscriptionError } = await this.supabase
        .from('subscriptions')
        .update({
          status: 'canceled',
          cancel_at_period_end: false, // Already canceled
          metadata: data.metadata || {},
          updated_at: new Date().toISOString()
        })
        .eq('id', subscriptionId)

      if (subscriptionError) {
        throw new Error(`Failed to cancel subscription record: ${subscriptionError.message}`)
      }

      await this.logEvent('subscription.canceled', subscriptionId, 'success', { 
        customerId: data.customerId 
      })

      return {
        success: true,
        message: `Subscription ${subscriptionId} canceled successfully`,
        data: { subscriptionId, status: 'canceled' }
      }
    } catch (error) {
      const subscriptionId = payload.data.subscriptionId || payload.data.id
      await this.logEvent('subscription.canceled', subscriptionId, 'error', { error: error.message })
      return {
        success: false,
        message: `Failed to process subscription.canceled: ${error.message}`
      }
    }
  }
}

export class WebhookProcessorFactory {
  private supabaseUrl: string
  private supabaseServiceKey: string

  constructor(supabaseUrl: string, supabaseServiceKey: string) {
    this.supabaseUrl = supabaseUrl
    this.supabaseServiceKey = supabaseServiceKey
  }

  createProcessor(eventType: string): BaseWebhookProcessor | null {
    switch (eventType) {
      case 'payment.succeeded':
        return new PaymentSucceededProcessor(this.supabaseUrl, this.supabaseServiceKey)
      case 'payment.failed':
        return new PaymentFailedProcessor(this.supabaseUrl, this.supabaseServiceKey)
      case 'subscription.created':
        return new SubscriptionCreatedProcessor(this.supabaseUrl, this.supabaseServiceKey)
      case 'subscription.updated':
        return new SubscriptionUpdatedProcessor(this.supabaseUrl, this.supabaseServiceKey)
      case 'subscription.canceled':
        return new SubscriptionCanceledProcessor(this.supabaseUrl, this.supabaseServiceKey)
      default:
        return null
    }
  }
}
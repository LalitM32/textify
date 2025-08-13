import { supabase } from '@/lib/supabase';
import { SubscriptionService } from './SubscriptionService';

export interface DodoWebhookEvent {
  type: string;
  data: {
    payment_id?: string;
    subscription_id?: string;
    customer_id?: string;
    status?: string;
    amount?: number;
    currency?: string;
    product_id?: string;
    metadata?: Record<string, any>;
  };
}

export class SubscriptionWebhookHandler {
  /**
   * Process webhook event from Dodo Payments
   */
  static async processWebhookEvent(event: DodoWebhookEvent): Promise<boolean> {
    try {
      console.log('Processing webhook event:', event.type, event.data);

      switch (event.type) {
        case 'payment.succeeded':
          return await this.handlePaymentSucceeded(event);
        case 'subscription.active':
          return await this.handleSubscriptionActive(event);
        case 'subscription.renewed':
          return await this.handleSubscriptionRenewed(event);
        case 'subscription.cancelled':
          return await this.handleSubscriptionCancelled(event);
        case 'subscription.expired':
          return await this.handleSubscriptionExpired(event);
        default:
          console.log('Unhandled webhook event type:', event.type);
          return true; // Return true for unhandled events to avoid retries
      }
    } catch (error) {
      console.error('Error processing webhook event:', error);
      return false;
    }
  }

  /**
   * Handle successful payment - activate subscription
   */
  private static async handlePaymentSucceeded(event: DodoWebhookEvent): Promise<boolean> {
    const { customer_id, subscription_id, product_id, metadata } = event.data;

    if (!customer_id) {
      console.error('No customer_id in payment.succeeded event');
      return false;
    }

    try {
      // Find user by Dodo customer ID or email
      const userId = await this.findUserByCustomerId(customer_id, metadata?.email);
      if (!userId) {
        console.error('Could not find user for customer_id:', customer_id);
        return false;
      }

      // Determine subscription plan based on product_id
      const plan = this.getSubscriptionPlan(product_id);
      if (!plan) {
        console.error('Unknown product_id for subscription:', product_id);
        return false;
      }

      // Calculate subscription end date (default to 1 month)
      const subscriptionEndDate = new Date();
      subscriptionEndDate.setMonth(subscriptionEndDate.getMonth() + 1);

      // Activate subscription
      const success = await SubscriptionService.activateSubscription(
        userId,
        plan,
        customer_id,
        subscription_id,
        subscriptionEndDate.toISOString()
      );

      if (success) {
        console.log('Subscription activated for user:', userId);
      }

      return success;
    } catch (error) {
      console.error('Error handling payment.succeeded:', error);
      return false;
    }
  }

  /**
   * Handle subscription activation
   */
  private static async handleSubscriptionActive(event: DodoWebhookEvent): Promise<boolean> {
    return await this.handlePaymentSucceeded(event);
  }

  /**
   * Handle subscription renewal
   */
  private static async handleSubscriptionRenewed(event: DodoWebhookEvent): Promise<boolean> {
    const { customer_id, subscription_id } = event.data;

    if (!customer_id) {
      console.error('No customer_id in subscription.renewed event');
      return false;
    }

    try {
      const userId = await this.findUserByCustomerId(customer_id);
      if (!userId) {
        console.error('Could not find user for customer_id:', customer_id);
        return false;
      }

      // Extend subscription by 1 month
      const { error } = await supabase
        .from('user_profiles')
        .update({
          subscription_status: 'active',
          subscription_end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        console.error('Error renewing subscription:', error);
        return false;
      }

      // Log renewal event
      await supabase
        .from('subscription_events')
        .insert({
          user_id: userId,
          event_type: 'subscription_renewed',
          old_status: 'active',
          new_status: 'active',
          metadata: { dodo_subscription_id: subscription_id },
        });

      console.log('Subscription renewed for user:', userId);
      return true;
    } catch (error) {
      console.error('Error handling subscription.renewed:', error);
      return false;
    }
  }

  /**
   * Handle subscription cancellation
   */
  private static async handleSubscriptionCancelled(event: DodoWebhookEvent): Promise<boolean> {
    const { customer_id, subscription_id } = event.data;

    if (!customer_id) {
      console.error('No customer_id in subscription.cancelled event');
      return false;
    }

    try {
      const userId = await this.findUserByCustomerId(customer_id);
      if (!userId) {
        console.error('Could not find user for customer_id:', customer_id);
        return false;
      }

      // Update subscription status to canceled
      const { error } = await supabase
        .from('user_profiles')
        .update({
          subscription_status: 'canceled',
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        console.error('Error canceling subscription:', error);
        return false;
      }

      // Log cancellation event
      await supabase
        .from('subscription_events')
        .insert({
          user_id: userId,
          event_type: 'subscription_canceled',
          old_status: 'active',
          new_status: 'canceled',
          metadata: { dodo_subscription_id: subscription_id },
        });

      console.log('Subscription canceled for user:', userId);
      return true;
    } catch (error) {
      console.error('Error handling subscription.cancelled:', error);
      return false;
    }
  }

  /**
   * Handle subscription expiration
   */
  private static async handleSubscriptionExpired(event: DodoWebhookEvent): Promise<boolean> {
    const { customer_id, subscription_id } = event.data;

    if (!customer_id) {
      console.error('No customer_id in subscription.expired event');
      return false;
    }

    try {
      const userId = await this.findUserByCustomerId(customer_id);
      if (!userId) {
        console.error('Could not find user for customer_id:', customer_id);
        return false;
      }

      // Update subscription status to expired
      const { error } = await supabase
        .from('user_profiles')
        .update({
          subscription_status: 'expired',
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        console.error('Error expiring subscription:', error);
        return false;
      }

      // Log expiration event
      await supabase
        .from('subscription_events')
        .insert({
          user_id: userId,
          event_type: 'subscription_expired',
          old_status: 'active',
          new_status: 'expired',
          metadata: { dodo_subscription_id: subscription_id },
        });

      console.log('Subscription expired for user:', userId);
      return true;
    } catch (error) {
      console.error('Error handling subscription.expired:', error);
      return false;
    }
  }

  /**
   * Find user by Dodo customer ID or email
   */
  private static async findUserByCustomerId(customerId: string, email?: string): Promise<string | null> {
    try {
      // First try to find by Dodo customer ID
      let { data, error } = await supabase
        .from('user_profiles')
        .select('id')
        .eq('dodo_customer_id', customerId)
        .single();

      if (!error && data) {
        return data.id;
      }

      // If not found and email is provided, try to find by email
      if (email) {
        ({ data, error } = await supabase
          .from('user_profiles')
          .select('id')
          .eq('email', email)
          .single());

        if (!error && data) {
          // Update the profile with the Dodo customer ID for future lookups
          await supabase
            .from('user_profiles')
            .update({ dodo_customer_id: customerId })
            .eq('id', data.id);

          return data.id;
        }
      }

      return null;
    } catch (error) {
      console.error('Error finding user by customer ID:', error);
      return null;
    }
  }

  /**
   * Determine subscription plan from product ID
   */
  private static getSubscriptionPlan(productId?: string): 'plus' | null {
    if (!productId) return null;

    // Map your Dodo Payments product IDs to subscription plans
    const productPlanMap: Record<string, 'plus'> = {
      'pdt_ebCV2SHf1zZrxB8IlMpHa': 'plus', // Plus Plan product ID
      // Add more product mappings as needed
    };

    return productPlanMap[productId] || null;
  }
}
import { supabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';

export interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  trial_start_date: string;
  trial_end_date: string;
  subscription_status: 'trial' | 'active' | 'expired' | 'canceled';
  subscription_plan?: 'plus';
  subscription_start_date?: string;
  subscription_end_date?: string;
  dodo_customer_id?: string;
  dodo_subscription_id?: string;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionEvent {
  id: string;
  user_id: string;
  event_type: 'trial_started' | 'trial_expired' | 'subscription_activated' | 'subscription_renewed' | 'subscription_expired' | 'subscription_canceled';
  old_status?: string;
  new_status?: string;
  metadata: Record<string, any>;
  created_at: string;
}

export class SubscriptionService {
  /**
   * Get user's subscription profile
   */
  static async getUserProfile(userId: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching user profile:', error);
      return null;
    }

    return data;
  }

  /**
   * Check if user has access to the application
   */
  static async hasAccess(userId: string): Promise<boolean> {
    const profile = await this.getUserProfile(userId);
    if (!profile) return false;

    // Check if trial is still active
    if (profile.subscription_status === 'trial') {
      const trialEndDate = new Date(profile.trial_end_date);
      const now = new Date();
      return now < trialEndDate;
    }

    // Check if subscription is active
    if (profile.subscription_status === 'active') {
      if (!profile.subscription_end_date) return true;
      const subscriptionEndDate = new Date(profile.subscription_end_date);
      const now = new Date();
      return now < subscriptionEndDate;
    }

    return false;
  }

  /**
   * Get days remaining in trial
   */
  static async getTrialDaysRemaining(userId: string): Promise<number> {
    const profile = await this.getUserProfile(userId);
    if (!profile || profile.subscription_status !== 'trial') return 0;

    const trialEndDate = new Date(profile.trial_end_date);
    const now = new Date();
    const diffTime = trialEndDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return Math.max(0, diffDays);
  }

  /**
   * Get subscription status details
   */
  static async getSubscriptionStatus(userId: string): Promise<{
    status: 'trial' | 'active' | 'expired' | 'canceled';
    daysRemaining?: number;
    plan?: string;
    endDate?: string;
  } | null> {
    const profile = await this.getUserProfile(userId);
    if (!profile) return null;

    const result: any = {
      status: profile.subscription_status,
      plan: profile.subscription_plan,
    };

    if (profile.subscription_status === 'trial') {
      result.daysRemaining = await this.getTrialDaysRemaining(userId);
      result.endDate = profile.trial_end_date;
    } else if (profile.subscription_status === 'active') {
      result.endDate = profile.subscription_end_date;
      if (profile.subscription_end_date) {
        const endDate = new Date(profile.subscription_end_date);
        const now = new Date();
        const diffTime = endDate.getTime() - now.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        result.daysRemaining = Math.max(0, diffDays);
      }
    }

    return result;
  }

  /**
   * Activate subscription for user
   */
  static async activateSubscription(
    userId: string,
    plan: 'plus',
    dodoCustomerId?: string,
    dodoSubscriptionId?: string,
    subscriptionEndDate?: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase.rpc('activate_subscription', {
        p_user_id: userId,
        p_plan: plan,
        p_dodo_customer_id: dodoCustomerId,
        p_dodo_subscription_id: dodoSubscriptionId,
        p_subscription_end_date: subscriptionEndDate,
      });

      if (error) {
        console.error('Error activating subscription:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error activating subscription:', error);
      return false;
    }
  }

  /**
   * Check and update expired subscriptions
   */
  static async checkExpiredSubscriptions(): Promise<void> {
    try {
      const { error } = await supabase.rpc('check_expired_subscriptions');
      if (error) {
        console.error('Error checking expired subscriptions:', error);
      }
    } catch (error) {
      console.error('Error checking expired subscriptions:', error);
    }
  }

  /**
   * Get subscription events for user
   */
  static async getSubscriptionEvents(userId: string): Promise<SubscriptionEvent[]> {
    const { data, error } = await supabase
      .from('subscription_events')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching subscription events:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Create or update user profile from Supabase auth user
   */
  static async syncUserProfile(user: User): Promise<UserProfile | null> {
    try {
      // First try to get existing profile
      let profile = await this.getUserProfile(user.id);
      
      if (!profile) {
        // Profile should be created automatically by trigger, but let's ensure it exists
        const { data, error } = await supabase
          .from('user_profiles')
          .upsert({
            id: user.id,
            email: user.email || '',
            full_name: user.user_metadata?.full_name || user.user_metadata?.name || '',
          })
          .select()
          .single();

        if (error) {
          console.error('Error creating user profile:', error);
          return null;
        }

        profile = data;
      }

      return profile;
    } catch (error) {
      console.error('Error syncing user profile:', error);
      return null;
    }
  }
}
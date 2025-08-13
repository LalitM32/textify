import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/contexts/SupabaseContext';
import { SubscriptionService, type UserProfile } from '@/lib/subscription/SubscriptionService';

export interface UseSubscriptionReturn {
  profile: UserProfile | null;
  hasAccess: boolean;
  isTrialActive: boolean;
  isSubscriptionActive: boolean;
  trialDaysRemaining: number;
  subscriptionStatus: 'trial' | 'active' | 'expired' | 'canceled' | null;
  loading: boolean;
  error: string | null;
  refreshProfile: () => Promise<void>;
  checkAccess: () => Promise<boolean>;
}

export const useSubscription = (): UseSubscriptionReturn => {
  const { user, loading: authLoading } = useSupabase();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setHasAccess(false);
      setTrialDaysRemaining(0);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Sync user profile first
      const syncedProfile = await SubscriptionService.syncUserProfile(user);
      if (!syncedProfile) {
        throw new Error('Failed to sync user profile');
      }

      setProfile(syncedProfile);

      // Check access
      const access = await SubscriptionService.hasAccess(user.id);
      setHasAccess(access);

      // Get trial days remaining if on trial
      if (syncedProfile.subscription_status === 'trial') {
        const daysRemaining = await SubscriptionService.getTrialDaysRemaining(user.id);
        setTrialDaysRemaining(daysRemaining);
      } else {
        setTrialDaysRemaining(0);
      }

      // Check for expired subscriptions
      await SubscriptionService.checkExpiredSubscriptions();

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load subscription data';
      setError(errorMessage);
      console.error('Error refreshing subscription profile:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const checkAccess = useCallback(async (): Promise<boolean> => {
    if (!user) return false;

    try {
      const access = await SubscriptionService.hasAccess(user.id);
      setHasAccess(access);
      return access;
    } catch (err) {
      console.error('Error checking access:', err);
      return false;
    }
  }, [user]);

  // Load profile when user changes
  useEffect(() => {
    if (!authLoading) {
      refreshProfile();
    }
  }, [user, authLoading, refreshProfile]);

  // Set up periodic access checks (every 5 minutes)
  useEffect(() => {
    if (!user || authLoading) return;

    const interval = setInterval(() => {
      checkAccess();
    }, 5 * 60 * 1000); // 5 minutes

    return () => clearInterval(interval);
  }, [user, authLoading, checkAccess]);

  const isTrialActive = profile?.subscription_status === 'trial' && hasAccess;
  const isSubscriptionActive = profile?.subscription_status === 'active' && hasAccess;

  return {
    profile,
    hasAccess,
    isTrialActive,
    isSubscriptionActive,
    trialDaysRemaining,
    subscriptionStatus: profile?.subscription_status || null,
    loading: authLoading || loading,
    error,
    refreshProfile,
    checkAccess,
  };
};
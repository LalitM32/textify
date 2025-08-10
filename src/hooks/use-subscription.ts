import { useState, useCallback, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PaymentService } from '@/lib/payments/PaymentService';
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';
import { usePaymentNotifications } from '@/hooks/use-payment-notifications';
import type { 
  Subscription, 
  CreateSubscriptionOptions, 
  SubscriptionUpdateOptions,
  PaymentError,
  PaymentErrorType 
} from '@/lib/payments/types';

export interface UseSubscriptionReturn {
  createSubscription: (options: CreateSubscriptionOptions) => Promise<void>;
  cancelSubscription: (subscriptionId: string) => Promise<void>;
  updateSubscription: (subscriptionId: string, options: SubscriptionUpdateOptions) => Promise<void>;
  subscriptions: Subscription[];
  activeSubscription: Subscription | null;
  isLoading: boolean;
  isCreating: boolean;
  isCanceling: boolean;
  isUpdating: boolean;
  error: string | null;
  clearError: () => void;
  refetchSubscriptions: () => Promise<void>;
}

// Mock API functions - these would be replaced with actual API calls
const subscriptionApi = {
  async getSubscriptions(): Promise<Subscription[]> {
    // This would make an actual API call to fetch subscriptions
    // For now, return mock data or empty array
    return [];
  },

  async createSubscription(options: CreateSubscriptionOptions): Promise<Subscription> {
    // This would make an actual API call to create a subscription
    // For now, return a mock subscription
    const mockSubscription: Subscription = {
      id: `sub_${Date.now()}`,
      customerId: options.customerId || `cus_${Date.now()}`,
      productId: options.productId,
      status: 'active',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      cancelAtPeriodEnd: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: options.metadata
    };
    return mockSubscription;
  },

  async cancelSubscription(subscriptionId: string): Promise<Subscription> {
    // This would make an actual API call to cancel a subscription
    const mockSubscription: Subscription = {
      id: subscriptionId,
      customerId: `cus_${Date.now()}`,
      productId: 'plus_subscription_monthly',
      status: 'canceled',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    return mockSubscription;
  },

  async updateSubscription(subscriptionId: string, options: SubscriptionUpdateOptions): Promise<Subscription> {
    // This would make an actual API call to update a subscription
    const mockSubscription: Subscription = {
      id: subscriptionId,
      customerId: `cus_${Date.now()}`,
      productId: 'plus_subscription_monthly',
      status: 'active',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: options.cancelAtPeriodEnd ?? false,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: options.metadata
    };
    return mockSubscription;
  }
};

export const useSubscription = (): UseSubscriptionReturn => {
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  
  const paymentServiceRef = useRef<PaymentService | null>(null);
  const configManagerRef = useRef<ConfigurationManager | null>(null);

  // Initialize payment service for subscription operations
  useEffect(() => {
    const initializeServices = async () => {
      try {
        configManagerRef.current = new ConfigurationManager();
        
        if (!configManagerRef.current.validateApiKeys()) {
          const errors = configManagerRef.current.getConfigurationErrors();
          throw new Error(`Payment configuration invalid: ${errors.join(', ')}`);
        }

        const config = configManagerRef.current.getPaymentConfig();
        paymentServiceRef.current = new PaymentService(config);
        await paymentServiceRef.current.initialize();
      } catch (err) {
        console.error('Failed to initialize subscription services:', err);
        setError(err instanceof Error ? err.message : 'Failed to initialize subscription services');
      }
    };

    initializeServices();

    return () => {
      if (paymentServiceRef.current) {
        paymentServiceRef.current.cleanup();
      }
    };
  }, []);

  // Query for fetching subscriptions
  const {
    data: subscriptions = [],
    isLoading,
    refetch: refetchSubscriptions
  } = useQuery({
    queryKey: ['subscriptions'],
    queryFn: subscriptionApi.getSubscriptions,
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
    onError: (err: Error) => {
      setError(err.message);
    }
  });

  // Find active subscription
  const activeSubscription = subscriptions.find(sub => 
    sub.status === 'active' || sub.status === 'trialing'
  ) || null;

  // Mutation for creating subscriptions
  const createSubscriptionMutation = useMutation({
    mutationFn: async (options: CreateSubscriptionOptions) => {
      if (!paymentServiceRef.current) {
        throw new Error('Payment service not initialized');
      }

      // For subscription creation, we'll use the checkout flow
      // The actual subscription will be created via webhook after successful payment
      await paymentServiceRef.current.openCheckout({
        products: [{
          productId: options.productId,
          quantity: 1
        }],
        customerEmail: options.customerEmail,
        redirectUrl: options.redirectUrl,
        queryParams: {
          subscription: 'true',
          ...(options.trialPeriodDays && { trial_days: options.trialPeriodDays.toString() })
        }
      });

      // Return a placeholder subscription - the real one will be created via webhook
      return subscriptionApi.createSubscription(options);
    },
    onSuccess: (subscription) => {
      // Invalidate and refetch subscriptions
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      setError(null);
    },
    onError: (err: Error) => {
      setError(err.message);
    }
  });

  // Mutation for canceling subscriptions
  const cancelSubscriptionMutation = useMutation({
    mutationFn: subscriptionApi.cancelSubscription,
    onSuccess: (subscription) => {
      // Update the subscription in the cache
      queryClient.setQueryData(['subscriptions'], (old: Subscription[] = []) => 
        old.map(sub => sub.id === subscription.id ? subscription : sub)
      );
      setError(null);
    },
    onError: (err: Error) => {
      setError(err.message);
    }
  });

  // Mutation for updating subscriptions
  const updateSubscriptionMutation = useMutation({
    mutationFn: ({ subscriptionId, options }: { subscriptionId: string; options: SubscriptionUpdateOptions }) =>
      subscriptionApi.updateSubscription(subscriptionId, options),
    onSuccess: (subscription) => {
      // Update the subscription in the cache
      queryClient.setQueryData(['subscriptions'], (old: Subscription[] = []) => 
        old.map(sub => sub.id === subscription.id ? subscription : sub)
      );
      setError(null);
    },
    onError: (err: Error) => {
      setError(err.message);
    }
  });

  const createSubscription = useCallback(async (options: CreateSubscriptionOptions) => {
    try {
      setError(null);
      await createSubscriptionMutation.mutateAsync(options);
    } catch (err) {
      // Error is already handled in the mutation's onError
      console.error('Failed to create subscription:', err);
    }
  }, [createSubscriptionMutation]);

  const cancelSubscription = useCallback(async (subscriptionId: string) => {
    try {
      setError(null);
      await cancelSubscriptionMutation.mutateAsync(subscriptionId);
    } catch (err) {
      // Error is already handled in the mutation's onError
      console.error('Failed to cancel subscription:', err);
    }
  }, [cancelSubscriptionMutation]);

  const updateSubscription = useCallback(async (subscriptionId: string, options: SubscriptionUpdateOptions) => {
    try {
      setError(null);
      await updateSubscriptionMutation.mutateAsync({ subscriptionId, options });
    } catch (err) {
      // Error is already handled in the mutation's onError
      console.error('Failed to update subscription:', err);
    }
  }, [updateSubscriptionMutation]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const refetchSubscriptionsCallback = useCallback(async () => {
    try {
      await refetchSubscriptions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refetch subscriptions');
    }
  }, [refetchSubscriptions]);

  return {
    createSubscription,
    cancelSubscription,
    updateSubscription,
    subscriptions,
    activeSubscription,
    isLoading,
    isCreating: createSubscriptionMutation.isLoading,
    isCanceling: cancelSubscriptionMutation.isLoading,
    isUpdating: updateSubscriptionMutation.isLoading,
    error,
    clearError,
    refetchSubscriptions: refetchSubscriptionsCallback
  };
};
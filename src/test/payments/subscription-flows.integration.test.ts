import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useSubscription } from '@/hooks/use-subscription';
import type { Subscription, SubscriptionStatus } from '@/lib/payments/types';

// Mock Supabase client
const mockSupabaseClient = {
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        single: vi.fn(),
        order: vi.fn(() => ({
          limit: vi.fn()
        }))
      })),
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn()
        }))
      })),
      update: vi.fn(() => ({
        eq: vi.fn(() => ({
          select: vi.fn(() => ({
            single: vi.fn()
          }))
        }))
      })),
      delete: vi.fn(() => ({
        eq: vi.fn()
      }))
    }))
  }))
};

vi.mock('@/lib/supabase', () => ({
  supabase: mockSupabaseClient
}));

// Mock Dodo Payments API calls
const mockDodoPaymentsAPI = {
  createSubscription: vi.fn(),
  retrieveSubscription: vi.fn(),
  updateSubscription: vi.fn(),
  cancelSubscription: vi.fn(),
  listSubscriptions: vi.fn()
};

vi.mock('@/lib/payments/api/DodoPaymentsAPI', () => ({
  DodoPaymentsAPI: vi.fn().mockImplementation(() => mockDodoPaymentsAPI)
}));

// Test data
const mockSubscription: Subscription = {
  id: 'sub_test_123',
  customerId: 'cus_test_456',
  productId: 'prod_test_subscription_789',
  status: 'active',
  currentPeriodStart: new Date('2024-01-01'),
  currentPeriodEnd: new Date('2024-02-01'),
  cancelAtPeriodEnd: false,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  metadata: {
    planName: 'Pro Plan',
    features: ['feature1', 'feature2']
  }
};

const mockCustomer = {
  id: 'cus_test_456',
  email: 'test@example.com',
  name: 'Test Customer'
};

describe('Subscription Flows Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock environment variables
    vi.stubEnv('VITE_DODO_PAYMENTS_API_KEY', 'test_pk_123456789');
    vi.stubEnv('VITE_DODO_PAYMENTS_WEBHOOK_SECRET', 'test_whsec_123456789');
    vi.stubEnv('VITE_DODO_PAYMENTS_MODE', 'test');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('Subscription Creation Flow', () => {
    it('should create a new subscription successfully', async () => {
      // Mock successful API responses
      mockDodoPaymentsAPI.createSubscription.mockResolvedValue({
        subscriptionId: mockSubscription.id,
        status: 'active',
        checkoutUrl: 'https://checkout.dodopayments.com/test_123'
      });

      mockSupabaseClient.from().insert().select().single.mockResolvedValue({
        data: mockSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      // Create subscription
      await act(async () => {
        await result.current.createSubscription(mockSubscription.productId);
      });

      // Verify API calls
      expect(mockDodoPaymentsAPI.createSubscription).toHaveBeenCalledWith({
        productId: mockSubscription.productId,
        customerId: expect.any(String),
        billingCurrency: 'USD'
      });

      // Verify database insertion
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions');

      // Verify state updates
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
        expect(result.current.error).toBe(null);
      });
    });

    it('should handle subscription creation with trial period', async () => {
      const subscriptionWithTrial = {
        ...mockSubscription,
        trialEnd: new Date('2024-01-15'),
        status: 'trialing' as SubscriptionStatus
      };

      mockDodoPaymentsAPI.createSubscription.mockResolvedValue({
        subscriptionId: subscriptionWithTrial.id,
        status: 'trialing',
        trialEnd: subscriptionWithTrial.trialEnd?.toISOString()
      });

      mockSupabaseClient.from().insert().select().single.mockResolvedValue({
        data: subscriptionWithTrial,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.createSubscription(mockSubscription.productId, {
          trialPeriodDays: 14
        });
      });

      expect(mockDodoPaymentsAPI.createSubscription).toHaveBeenCalledWith({
        productId: mockSubscription.productId,
        customerId: expect.any(String),
        billingCurrency: 'USD',
        trialPeriodDays: 14
      });
    });

    it('should handle subscription creation failure', async () => {
      mockDodoPaymentsAPI.createSubscription.mockRejectedValue(
        new Error('Subscription creation failed')
      );

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        try {
          await result.current.createSubscription(mockSubscription.productId);
        } catch (error) {
          // Expected to fail
        }
      });

      await waitFor(() => {
        expect(result.current.error).toBe('Subscription creation failed');
        expect(result.current.isLoading).toBe(false);
      });
    });
  });

  describe('Subscription Management Flow', () => {
    it('should retrieve subscription details', async () => {
      mockDodoPaymentsAPI.retrieveSubscription.mockResolvedValue(mockSubscription);
      mockSupabaseClient.from().select().eq().single.mockResolvedValue({
        data: mockSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.getSubscription(mockSubscription.id);
      });

      expect(mockDodoPaymentsAPI.retrieveSubscription).toHaveBeenCalledWith(mockSubscription.id);
    });

    it('should update subscription successfully', async () => {
      const updatedSubscription = {
        ...mockSubscription,
        cancelAtPeriodEnd: true,
        updatedAt: new Date()
      };

      mockDodoPaymentsAPI.updateSubscription.mockResolvedValue(updatedSubscription);
      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: updatedSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.updateSubscription(mockSubscription.id, {
          cancelAtPeriodEnd: true
        });
      });

      expect(mockDodoPaymentsAPI.updateSubscription).toHaveBeenCalledWith(
        mockSubscription.id,
        { cancelAtPeriodEnd: true }
      );
    });

    it('should cancel subscription at period end', async () => {
      const cancelledSubscription = {
        ...mockSubscription,
        cancelAtPeriodEnd: true,
        status: 'active' as SubscriptionStatus // Still active until period end
      };

      mockDodoPaymentsAPI.updateSubscription.mockResolvedValue(cancelledSubscription);
      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: cancelledSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.cancelSubscription(mockSubscription.id);
      });

      expect(mockDodoPaymentsAPI.updateSubscription).toHaveBeenCalledWith(
        mockSubscription.id,
        { cancelAtPeriodEnd: true }
      );
    });

    it('should cancel subscription immediately', async () => {
      const cancelledSubscription = {
        ...mockSubscription,
        status: 'canceled' as SubscriptionStatus,
        canceledAt: new Date()
      };

      mockDodoPaymentsAPI.cancelSubscription.mockResolvedValue(cancelledSubscription);
      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: cancelledSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.cancelSubscription(mockSubscription.id, { immediate: true });
      });

      expect(mockDodoPaymentsAPI.cancelSubscription).toHaveBeenCalledWith(mockSubscription.id);
    });
  });

  describe('Subscription Status Changes', () => {
    it('should handle subscription status change to past_due', async () => {
      const pastDueSubscription = {
        ...mockSubscription,
        status: 'past_due' as SubscriptionStatus
      };

      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: pastDueSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      // Simulate webhook event updating subscription status
      await act(async () => {
        await result.current.handleSubscriptionStatusChange(
          mockSubscription.id,
          'past_due'
        );
      });

      expect(mockSupabaseClient.from).toHaveBeenCalledWith('subscriptions');
    });

    it('should handle subscription status change to unpaid', async () => {
      const unpaidSubscription = {
        ...mockSubscription,
        status: 'unpaid' as SubscriptionStatus
      };

      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: unpaidSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.handleSubscriptionStatusChange(
          mockSubscription.id,
          'unpaid'
        );
      });

      // Verify status was updated
      expect(mockSupabaseClient.from().update).toHaveBeenCalled();
    });

    it('should handle subscription reactivation', async () => {
      const reactivatedSubscription = {
        ...mockSubscription,
        status: 'active' as SubscriptionStatus,
        cancelAtPeriodEnd: false
      };

      mockDodoPaymentsAPI.updateSubscription.mockResolvedValue(reactivatedSubscription);
      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: reactivatedSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.reactivateSubscription(mockSubscription.id);
      });

      expect(mockDodoPaymentsAPI.updateSubscription).toHaveBeenCalledWith(
        mockSubscription.id,
        { cancelAtPeriodEnd: false }
      );
    });
  });

  describe('Subscription Billing Cycle Management', () => {
    it('should handle billing cycle renewal', async () => {
      const renewedSubscription = {
        ...mockSubscription,
        currentPeriodStart: new Date('2024-02-01'),
        currentPeriodEnd: new Date('2024-03-01')
      };

      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: renewedSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.handleBillingCycleRenewal(
          mockSubscription.id,
          {
            currentPeriodStart: renewedSubscription.currentPeriodStart,
            currentPeriodEnd: renewedSubscription.currentPeriodEnd
          }
        );
      });

      expect(mockSupabaseClient.from().update).toHaveBeenCalled();
    });

    it('should handle proration for plan changes', async () => {
      const upgradedSubscription = {
        ...mockSubscription,
        productId: 'prod_test_premium_789',
        metadata: {
          ...mockSubscription.metadata,
          planName: 'Premium Plan',
          prorationAmount: 1500 // $15.00 prorated charge
        }
      };

      mockDodoPaymentsAPI.updateSubscription.mockResolvedValue(upgradedSubscription);
      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: upgradedSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.changePlan(
          mockSubscription.id,
          'prod_test_premium_789',
          { prorate: true }
        );
      });

      expect(mockDodoPaymentsAPI.updateSubscription).toHaveBeenCalledWith(
        mockSubscription.id,
        {
          productId: 'prod_test_premium_789',
          prorate: true
        }
      );
    });
  });

  describe('Subscription Error Scenarios', () => {
    it('should handle payment method failure', async () => {
      const failedSubscription = {
        ...mockSubscription,
        status: 'past_due' as SubscriptionStatus,
        lastPaymentError: {
          code: 'card_declined',
          message: 'Your card was declined'
        }
      };

      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: failedSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.handlePaymentFailure(
          mockSubscription.id,
          {
            code: 'card_declined',
            message: 'Your card was declined'
          }
        );
      });

      expect(mockSupabaseClient.from().update).toHaveBeenCalled();
    });

    it('should handle subscription creation with invalid product', async () => {
      mockDodoPaymentsAPI.createSubscription.mockRejectedValue(
        new Error('Invalid product ID')
      );

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        try {
          await result.current.createSubscription('invalid_product_id');
        } catch (error) {
          // Expected to fail
        }
      });

      await waitFor(() => {
        expect(result.current.error).toBe('Invalid product ID');
      });
    });

    it('should handle database connection errors', async () => {
      mockSupabaseClient.from().insert().select().single.mockResolvedValue({
        data: null,
        error: { message: 'Database connection failed' }
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        try {
          await result.current.createSubscription(mockSubscription.productId);
        } catch (error) {
          // Expected to fail
        }
      });

      await waitFor(() => {
        expect(result.current.error).toContain('Database connection failed');
      });
    });
  });

  describe('Subscription Data Synchronization', () => {
    it('should sync subscription data between Dodo Payments and local database', async () => {
      const remoteSubscription = {
        ...mockSubscription,
        status: 'active' as SubscriptionStatus,
        currentPeriodEnd: new Date('2024-02-15') // Different from local
      };

      mockDodoPaymentsAPI.retrieveSubscription.mockResolvedValue(remoteSubscription);
      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: remoteSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.syncSubscription(mockSubscription.id);
      });

      expect(mockDodoPaymentsAPI.retrieveSubscription).toHaveBeenCalledWith(mockSubscription.id);
      expect(mockSupabaseClient.from().update).toHaveBeenCalled();
    });

    it('should handle sync conflicts gracefully', async () => {
      const remoteSubscription = {
        ...mockSubscription,
        status: 'canceled' as SubscriptionStatus
      };

      const localSubscription = {
        ...mockSubscription,
        status: 'active' as SubscriptionStatus
      };

      mockDodoPaymentsAPI.retrieveSubscription.mockResolvedValue(remoteSubscription);
      mockSupabaseClient.from().select().eq().single.mockResolvedValue({
        data: localSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.syncSubscription(mockSubscription.id);
      });

      // Should prioritize remote data in case of conflicts
      expect(mockSupabaseClient.from().update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'canceled'
        })
      );
    });
  });

  describe('Subscription Lifecycle Events', () => {
    it('should handle trial ending event', async () => {
      const trialEndedSubscription = {
        ...mockSubscription,
        status: 'active' as SubscriptionStatus,
        trialEnd: null // Trial has ended
      };

      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: trialEndedSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.handleTrialEnded(mockSubscription.id);
      });

      expect(mockSupabaseClient.from().update).toHaveBeenCalled();
    });

    it('should handle subscription renewal event', async () => {
      const renewedSubscription = {
        ...mockSubscription,
        currentPeriodStart: new Date('2024-02-01'),
        currentPeriodEnd: new Date('2024-03-01'),
        renewalCount: (mockSubscription.renewalCount || 0) + 1
      };

      mockSupabaseClient.from().update().eq().select().single.mockResolvedValue({
        data: renewedSubscription,
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.handleSubscriptionRenewal(
          mockSubscription.id,
          {
            currentPeriodStart: renewedSubscription.currentPeriodStart,
            currentPeriodEnd: renewedSubscription.currentPeriodEnd
          }
        );
      });

      expect(mockSupabaseClient.from().update).toHaveBeenCalled();
    });
  });

  describe('Subscription Query and Caching', () => {
    it('should cache subscription data efficiently', async () => {
      mockSupabaseClient.from().select().eq().order().limit.mockResolvedValue({
        data: [mockSubscription],
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      // First call should fetch from API
      await act(async () => {
        await result.current.getSubscriptions();
      });

      // Second call should use cached data
      await act(async () => {
        await result.current.getSubscriptions();
      });

      // Should only make one database call due to caching
      expect(mockSupabaseClient.from).toHaveBeenCalledTimes(1);
    });

    it('should invalidate cache on subscription changes', async () => {
      mockSupabaseClient.from().select().eq().order().limit.mockResolvedValue({
        data: [mockSubscription],
        error: null
      });

      const { result } = renderHook(() => useSubscription());

      // Initial fetch
      await act(async () => {
        await result.current.getSubscriptions();
      });

      // Update subscription (should invalidate cache)
      await act(async () => {
        await result.current.updateSubscription(mockSubscription.id, {
          cancelAtPeriodEnd: true
        });
      });

      // Next fetch should call API again
      await act(async () => {
        await result.current.getSubscriptions();
      });

      expect(mockSupabaseClient.from).toHaveBeenCalledTimes(2);
    });
  });
});
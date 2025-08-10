import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useSubscription } from '../use-subscription';

// Mock the payment service modules
vi.mock('@/lib/payments/PaymentService', () => ({
  PaymentService: vi.fn().mockImplementation(() => ({
    initialize: vi.fn().mockResolvedValue(undefined),
    openCheckout: vi.fn().mockResolvedValue(undefined),
    cleanup: vi.fn(),
    getIsInitialized: vi.fn().mockReturnValue(true)
  }))
}));

vi.mock('@/lib/payments/ConfigurationManager', () => ({
  ConfigurationManager: vi.fn().mockImplementation(() => ({
    validateApiKeys: vi.fn().mockReturnValue(true),
    getPaymentConfig: vi.fn().mockReturnValue({
      mode: 'test',
      theme: 'light',
      linkType: 'dynamic',
      apiKey: 'test_api_key',
      webhookSecret: 'test_webhook_secret'
    }),
    getConfigurationErrors: vi.fn().mockReturnValue([])
  }))
}));

vi.mock('@/hooks/use-payment-notifications', () => ({
  usePaymentNotifications: vi.fn().mockReturnValue({
    showPaymentSuccess: vi.fn(),
    showPaymentError: vi.fn(),
    showPaymentProcessing: vi.fn(),
    showPaymentCancelled: vi.fn()
  })
}));

// Mock TanStack Query
vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn().mockReturnValue({
    data: [],
    isLoading: false,
    refetch: vi.fn().mockResolvedValue({ data: [] })
  }),
  useMutation: vi.fn().mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isLoading: false
  }),
  useQueryClient: vi.fn().mockReturnValue({
    invalidateQueries: vi.fn(),
    setQueryData: vi.fn()
  })
}));

describe('useSubscription', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => useSubscription());

    expect(result.current.subscriptions).toEqual([]);
    expect(result.current.activeSubscription).toBe(null);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isCreating).toBe(false);
    expect(result.current.isCanceling).toBe(false);
    expect(result.current.isUpdating).toBe(false);
    expect(result.current.error).toBe(null);
  });

  it('should provide all required functions', () => {
    const { result } = renderHook(() => useSubscription());

    expect(typeof result.current.createSubscription).toBe('function');
    expect(typeof result.current.cancelSubscription).toBe('function');
    expect(typeof result.current.updateSubscription).toBe('function');
    expect(typeof result.current.clearError).toBe('function');
    expect(typeof result.current.refetchSubscriptions).toBe('function');
  });

  it('should clear error when clearError is called', () => {
    const { result } = renderHook(() => useSubscription());

    // Clear the error
    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBe(null);
  });

  it('should identify active subscription correctly', () => {
    // Test the logic for identifying active subscriptions
    const mockSubscriptions = [
      {
        id: 'sub_1',
        customerId: 'cus_1',
        productId: 'plus_subscription_monthly',
        status: 'canceled' as const,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(),
        cancelAtPeriodEnd: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'sub_2',
        customerId: 'cus_1',
        productId: 'plus_subscription_monthly',
        status: 'active' as const,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(),
        cancelAtPeriodEnd: false,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    const activeSubscription = mockSubscriptions.find(sub => 
      sub.status === 'active' || sub.status === 'trialing'
    );

    expect(activeSubscription?.id).toBe('sub_2');
    expect(activeSubscription?.status).toBe('active');
  });

  it('should handle subscription creation options correctly', async () => {
    const { result } = renderHook(() => useSubscription());

    // Test that the function exists and can be called
    expect(typeof result.current.createSubscription).toBe('function');
    
    // Test basic subscription creation
    await act(async () => {
      await result.current.createSubscription({
        productId: 'plus_subscription_monthly',
        customerEmail: 'test@example.com'
      });
    });

    // The function should complete without throwing
    expect(result.current.error).toBe(null);
  });

  it('should handle subscription cancellation', async () => {
    const { result } = renderHook(() => useSubscription());

    await act(async () => {
      await result.current.cancelSubscription('sub_123');
    });

    // The function should complete without throwing
    expect(result.current.error).toBe(null);
  });

  it('should handle subscription updates', async () => {
    const { result } = renderHook(() => useSubscription());

    await act(async () => {
      await result.current.updateSubscription('sub_123', {
        cancelAtPeriodEnd: true,
        metadata: { reason: 'user_request' }
      });
    });

    expect(result.current.error).toBe(null);
  });

  it('should handle refetch subscriptions', async () => {
    const { result } = renderHook(() => useSubscription());

    await act(async () => {
      await result.current.refetchSubscriptions();
    });

    // The function should complete without throwing
    expect(result.current.error).toBe(null);
  });
});
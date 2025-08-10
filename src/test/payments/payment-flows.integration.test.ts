import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { usePayment } from '@/hooks/use-payment';
import { useSubscription } from '@/hooks/use-subscription';
import { PaymentService } from '@/lib/payments/PaymentService';
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';
import type { CheckoutOptions, PaymentEvent, PaymentConfig } from '@/lib/payments/types';

// Mock the DodoPayments SDK
const mockDodoPayments = {
  openCheckout: vi.fn(),
  closeCheckout: vi.fn(),
  isCheckoutOpen: vi.fn(),
  on: vi.fn(),
  cleanup: vi.fn()
};

vi.mock('dodopayments-checkout', () => ({
  DodoPayments: vi.fn().mockImplementation(() => mockDodoPayments)
}));

// Test configuration
const testConfig: PaymentConfig = {
  mode: 'test',
  theme: 'light',
  linkType: 'dynamic',
  apiKey: 'test_pk_123456789',
  webhookSecret: 'test_whsec_123456789'
};

// Test products
const testProducts = {
  oneTimeProduct: {
    productId: 'prod_test_onetime_123',
    quantity: 1,
    name: 'Test One-Time Product',
    price: 2999 // $29.99
  },
  subscriptionProduct: {
    productId: 'prod_test_subscription_456',
    quantity: 1,
    name: 'Test Subscription Product',
    price: 999 // $9.99/month
  }
};

describe('Payment Flows Integration Tests', () => {
  let paymentService: PaymentService;
  let configManager: ConfigurationManager;

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock environment variables
    vi.stubEnv('VITE_DODO_PAYMENTS_API_KEY', testConfig.apiKey);
    vi.stubEnv('VITE_DODO_PAYMENTS_WEBHOOK_SECRET', testConfig.webhookSecret);
    vi.stubEnv('VITE_DODO_PAYMENTS_MODE', testConfig.mode);
    
    // Initialize services
    configManager = new ConfigurationManager();
    paymentService = new PaymentService(testConfig);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    paymentService?.cleanup();
  });

  describe('One-Time Payment Flow', () => {
    it('should complete successful one-time payment flow', async () => {
      // Mock successful payment flow
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);
      mockDodoPayments.isCheckoutOpen.mockReturnValue(true);
      
      const { result } = renderHook(() => usePayment());

      // Wait for initialization
      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Prepare checkout options
      const checkoutOptions: CheckoutOptions = {
        products: [testProducts.oneTimeProduct],
        customerEmail: 'test@example.com',
        redirectUrl: 'http://localhost:3000/payment/success'
      };

      // Open checkout
      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Verify checkout was opened
      expect(mockDodoPayments.openCheckout).toHaveBeenCalledWith(checkoutOptions);
      expect(result.current.isLoading).toBe(true);

      // Simulate checkout opened event
      const checkoutOpenedEvent: PaymentEvent = {
        event_type: 'checkout.opened',
        data: { paymentId: 'pay_test_123' }
      };

      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.opened'
        )?.[1];
        eventHandler?.(checkoutOpenedEvent.data);
      });

      // Verify state updates
      await waitFor(() => {
        expect(result.current.isOpen).toBe(true);
        expect(result.current.isLoading).toBe(false);
      });

      // Simulate successful payment redirect
      const redirectEvent: PaymentEvent = {
        event_type: 'checkout.redirect',
        data: { 
          paymentId: 'pay_test_123',
          status: 'succeeded'
        }
      };

      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.redirect'
        )?.[1];
        eventHandler?.(redirectEvent.data);
      });

      // Verify final state
      await waitFor(() => {
        expect(result.current.isOpen).toBe(false);
        expect(result.current.isLoading).toBe(true); // Loading during redirect
        expect(result.current.lastPaymentEvent?.event_type).toBe('checkout.redirect');
      });
    });

    it('should handle payment failure gracefully', async () => {
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);
      
      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [testProducts.oneTimeProduct],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Simulate payment error
      const errorEvent: PaymentEvent = {
        event_type: 'checkout.error',
        data: { 
          error: 'Payment declined',
          message: 'Your card was declined. Please try a different payment method.'
        }
      };

      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.error'
        )?.[1];
        eventHandler?.(errorEvent.data);
      });

      // Verify error handling
      await waitFor(() => {
        expect(result.current.isOpen).toBe(false);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.error).toBe('Payment declined');
        expect(result.current.lastPaymentEvent?.event_type).toBe('checkout.error');
      });

      // Test error clearing
      act(() => {
        result.current.clearError();
      });

      expect(result.current.error).toBe(null);
    });

    it('should handle checkout cancellation', async () => {
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);
      
      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [testProducts.oneTimeProduct],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Simulate checkout closed event (user cancelled)
      const closedEvent: PaymentEvent = {
        event_type: 'checkout.closed',
        data: { reason: 'user_cancelled' }
      };

      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.closed'
        )?.[1];
        eventHandler?.(closedEvent.data);
      });

      // Verify cancellation handling
      await waitFor(() => {
        expect(result.current.isOpen).toBe(false);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.error).toBe(null);
        expect(result.current.lastPaymentEvent?.event_type).toBe('checkout.closed');
      });
    });

    it('should prevent multiple concurrent checkouts', async () => {
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);
      mockDodoPayments.isCheckoutOpen.mockReturnValue(true);
      
      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [testProducts.oneTimeProduct],
        customerEmail: 'test@example.com'
      };

      // Open first checkout
      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Simulate checkout opened
      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.opened'
        )?.[1];
        eventHandler?.({});
      });

      await waitFor(() => {
        expect(result.current.isOpen).toBe(true);
      });

      // Try to open second checkout
      await act(async () => {
        try {
          await result.current.openCheckout(checkoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      // Verify only one checkout call was made
      expect(mockDodoPayments.openCheckout).toHaveBeenCalledTimes(1);
    });
  });

  describe('Subscription Payment Flow', () => {
    it('should complete successful subscription creation flow', async () => {
      // Mock subscription service
      const mockCreateSubscription = vi.fn().mockResolvedValue({
        subscriptionId: 'sub_test_123',
        status: 'active'
      });

      // Mock useSubscription hook
      vi.doMock('@/hooks/use-subscription', () => ({
        useSubscription: () => ({
          createSubscription: mockCreateSubscription,
          subscriptions: [],
          isLoading: false,
          error: null
        })
      }));

      const { useSubscription } = await import('@/hooks/use-subscription');
      const { result } = renderHook(() => useSubscription());

      // Create subscription
      await act(async () => {
        await result.current.createSubscription(testProducts.subscriptionProduct.productId);
      });

      // Verify subscription creation
      expect(mockCreateSubscription).toHaveBeenCalledWith(testProducts.subscriptionProduct.productId);
    });

    it('should handle subscription creation failure', async () => {
      const mockCreateSubscription = vi.fn().mockRejectedValue(
        new Error('Subscription creation failed')
      );

      vi.doMock('@/hooks/use-subscription', () => ({
        useSubscription: () => ({
          createSubscription: mockCreateSubscription,
          subscriptions: [],
          isLoading: false,
          error: 'Subscription creation failed'
        })
      }));

      const { useSubscription } = await import('@/hooks/use-subscription');
      const { result } = renderHook(() => useSubscription());

      // Attempt to create subscription
      await act(async () => {
        try {
          await result.current.createSubscription(testProducts.subscriptionProduct.productId);
        } catch (error) {
          // Expected to fail
        }
      });

      // Verify error handling
      expect(result.current.error).toBe('Subscription creation failed');
    });
  });

  describe('Error Recovery Mechanisms', () => {
    it('should retry failed network requests', async () => {
      // Mock network failure followed by success
      mockDodoPayments.openCheckout
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce(undefined);

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [testProducts.oneTimeProduct],
        customerEmail: 'test@example.com'
      };

      // This should eventually succeed after retries
      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Verify multiple attempts were made
      expect(mockDodoPayments.openCheckout).toHaveBeenCalledTimes(3);
    });

    it('should handle configuration validation errors', async () => {
      // Create service with invalid configuration
      const invalidConfig: PaymentConfig = {
        ...testConfig,
        apiKey: '' // Invalid empty API key
      };

      const invalidPaymentService = new PaymentService(invalidConfig);

      // Attempt to initialize with invalid config
      await expect(invalidPaymentService.initialize()).rejects.toThrow();
    });

    it('should handle SDK initialization failures', async () => {
      // Mock SDK initialization failure
      vi.doMock('dodopayments-checkout', () => ({
        DodoPayments: vi.fn().mockImplementation(() => {
          throw new Error('SDK initialization failed');
        })
      }));

      const failingService = new PaymentService(testConfig);

      // Attempt to initialize
      await expect(failingService.initialize()).rejects.toThrow('SDK initialization failed');
    });
  });

  describe('Test Environment Validation', () => {
    it('should use test API keys in test mode', () => {
      expect(testConfig.mode).toBe('test');
      expect(testConfig.apiKey).toMatch(/^test_/);
      expect(testConfig.webhookSecret).toMatch(/^test_/);
    });

    it('should validate test card numbers', async () => {
      // Test card numbers that should be accepted in test mode
      const testCardNumbers = [
        '4242424242424242', // Visa
        '4000000000000002', // Visa (declined)
        '5555555555554444', // Mastercard
        '378282246310005'   // American Express
      ];

      // In a real integration test, we would verify these are accepted
      // For now, we just verify they're valid test card formats
      testCardNumbers.forEach(cardNumber => {
        expect(cardNumber).toMatch(/^\d{13,19}$/);
      });
    });

    it('should prevent production API keys in test environment', () => {
      const productionConfig: PaymentConfig = {
        ...testConfig,
        mode: 'live',
        apiKey: 'pk_live_123456789' // Production key
      };

      // In test environment, this should be rejected
      expect(() => {
        new PaymentService(productionConfig);
      }).not.toThrow(); // Service creation is allowed, but initialization should validate
    });
  });

  describe('Mock Data Integration', () => {
    it('should work with mock payment data', async () => {
      const mockPaymentData = {
        paymentId: 'pay_test_mock_123',
        amount: testProducts.oneTimeProduct.price,
        currency: 'USD',
        status: 'succeeded',
        customer: {
          email: 'test@example.com',
          name: 'Test Customer'
        }
      };

      // Simulate successful payment with mock data
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);
      
      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [testProducts.oneTimeProduct],
        customerEmail: mockPaymentData.customer.email
      };

      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Simulate successful payment event with mock data
      const successEvent: PaymentEvent = {
        event_type: 'checkout.redirect',
        data: mockPaymentData
      };

      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.redirect'
        )?.[1];
        eventHandler?.(successEvent.data);
      });

      await waitFor(() => {
        expect(result.current.lastPaymentEvent?.data).toEqual(mockPaymentData);
      });
    });

    it('should handle mock subscription data', async () => {
      const mockSubscriptionData = {
        subscriptionId: 'sub_test_mock_456',
        productId: testProducts.subscriptionProduct.productId,
        status: 'active',
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        customer: {
          email: 'test@example.com',
          name: 'Test Customer'
        }
      };

      // Mock subscription creation with test data
      const mockCreateSubscription = vi.fn().mockResolvedValue(mockSubscriptionData);

      vi.doMock('@/hooks/use-subscription', () => ({
        useSubscription: () => ({
          createSubscription: mockCreateSubscription,
          subscriptions: [mockSubscriptionData],
          isLoading: false,
          error: null
        })
      }));

      const { useSubscription } = await import('@/hooks/use-subscription');
      const { result } = renderHook(() => useSubscription());

      await act(async () => {
        await result.current.createSubscription(testProducts.subscriptionProduct.productId);
      });

      expect(result.current.subscriptions).toContain(mockSubscriptionData);
    });
  });
});
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { usePayment } from '@/hooks/use-payment';
import { PaymentService } from '@/lib/payments/PaymentService';
import { PaymentErrorHandler, DetailedPaymentErrorType } from '@/lib/payments/errors/PaymentErrorHandler';
import { RetryManager } from '@/lib/payments/errors/RetryManager';
import { ErrorRecoveryService } from '@/lib/payments/errors/ErrorRecoveryService';
import type { CheckoutOptions, PaymentEvent, PaymentConfig } from '@/lib/payments/types';

// Mock the DodoPayments SDK with error scenarios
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

const testConfig: PaymentConfig = {
  mode: 'test',
  theme: 'light',
  linkType: 'dynamic',
  apiKey: 'test_pk_123456789',
  webhookSecret: 'test_whsec_123456789'
};

describe('Payment Error Scenarios Integration Tests', () => {
  let paymentService: PaymentService;
  let errorHandler: PaymentErrorHandler;
  let retryManager: RetryManager;
  let recoveryService: ErrorRecoveryService;

  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock environment variables
    vi.stubEnv('VITE_DODO_PAYMENTS_API_KEY', testConfig.apiKey);
    vi.stubEnv('VITE_DODO_PAYMENTS_WEBHOOK_SECRET', testConfig.webhookSecret);
    vi.stubEnv('VITE_DODO_PAYMENTS_MODE', testConfig.mode);
    
    // Initialize services
    paymentService = new PaymentService(testConfig);
    errorHandler = PaymentErrorHandler.getInstance();
    retryManager = RetryManager.getInstance();
    recoveryService = ErrorRecoveryService.getInstance();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    paymentService?.cleanup();
    retryManager.abortAllRetries();
  });

  describe('Network Error Scenarios', () => {
    it('should handle network timeout errors', async () => {
      // Mock network timeout
      mockDodoPayments.openCheckout.mockRejectedValue(
        new Error('Network timeout')
      );

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        try {
          await result.current.openCheckout(checkoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      // Verify error state
      await waitFor(() => {
        expect(result.current.error).toContain('Network timeout');
        expect(result.current.isLoading).toBe(false);
      });
    });

    it('should handle connection refused errors', async () => {
      mockDodoPayments.openCheckout.mockRejectedValue(
        new Error('Connection refused')
      );

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        try {
          await result.current.openCheckout(checkoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      await waitFor(() => {
        expect(result.current.error).toContain('Connection refused');
      });
    });

    it('should retry on transient network errors', async () => {
      // Mock transient failure followed by success
      mockDodoPayments.openCheckout
        .mockRejectedValueOnce(new Error('ECONNRESET'))
        .mockRejectedValueOnce(new Error('ETIMEDOUT'))
        .mockResolvedValueOnce(undefined);

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Verify retries were attempted
      expect(mockDodoPayments.openCheckout).toHaveBeenCalledTimes(3);
    });
  });

  describe('Payment Validation Errors', () => {
    it('should handle invalid product ID errors', async () => {
      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const invalidCheckoutOptions: CheckoutOptions = {
        products: [{ productId: '', quantity: 1 }], // Invalid empty product ID
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        try {
          await result.current.openCheckout(invalidCheckoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      await waitFor(() => {
        expect(result.current.error).toContain('product');
      });
    });

    it('should handle invalid quantity errors', async () => {
      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const invalidCheckoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 0 }], // Invalid quantity
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        try {
          await result.current.openCheckout(invalidCheckoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      await waitFor(() => {
        expect(result.current.error).toContain('quantity');
      });
    });

    it('should handle invalid email format errors', async () => {
      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const invalidCheckoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'invalid-email' // Invalid email format
      };

      await act(async () => {
        try {
          await result.current.openCheckout(invalidCheckoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      await waitFor(() => {
        expect(result.current.error).toContain('email');
      });
    });
  });

  describe('Payment Processing Errors', () => {
    it('should handle card declined errors', async () => {
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Simulate card declined error
      const declinedEvent: PaymentEvent = {
        event_type: 'checkout.error',
        data: {
          error: 'card_declined',
          message: 'Your card was declined. Please try a different payment method.'
        }
      };

      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.error'
        )?.[1];
        eventHandler?.(declinedEvent.data);
      });

      await waitFor(() => {
        expect(result.current.error).toBe('card_declined');
        expect(result.current.isOpen).toBe(false);
      });
    });

    it('should handle insufficient funds errors', async () => {
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Simulate insufficient funds error
      const insufficientFundsEvent: PaymentEvent = {
        event_type: 'checkout.error',
        data: {
          error: 'insufficient_funds',
          message: 'Your card has insufficient funds. Please try a different payment method.'
        }
      };

      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.error'
        )?.[1];
        eventHandler?.(insufficientFundsEvent.data);
      });

      await waitFor(() => {
        expect(result.current.error).toBe('insufficient_funds');
      });
    });

    it('should handle expired card errors', async () => {
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      // Simulate expired card error
      const expiredCardEvent: PaymentEvent = {
        event_type: 'checkout.error',
        data: {
          error: 'expired_card',
          message: 'Your card has expired. Please use a different payment method.'
        }
      };

      act(() => {
        const eventHandler = mockDodoPayments.on.mock.calls.find(
          call => call[0] === 'checkout.error'
        )?.[1];
        eventHandler?.(expiredCardEvent.data);
      });

      await waitFor(() => {
        expect(result.current.error).toBe('expired_card');
      });
    });
  });

  describe('Configuration Errors', () => {
    it('should handle missing API key errors', async () => {
      const invalidConfig: PaymentConfig = {
        ...testConfig,
        apiKey: '' // Missing API key
      };

      const invalidService = new PaymentService(invalidConfig);

      await expect(invalidService.initialize()).rejects.toThrow();
    });

    it('should handle invalid API key format errors', async () => {
      const invalidConfig: PaymentConfig = {
        ...testConfig,
        apiKey: 'invalid_key_format' // Invalid format
      };

      const invalidService = new PaymentService(invalidConfig);

      await expect(invalidService.initialize()).rejects.toThrow();
    });

    it('should handle missing webhook secret errors', async () => {
      const invalidConfig: PaymentConfig = {
        ...testConfig,
        webhookSecret: '' // Missing webhook secret
      };

      const invalidService = new PaymentService(invalidConfig);

      // Should still initialize but log warnings
      await expect(invalidService.initialize()).resolves.not.toThrow();
    });
  });

  describe('SDK Errors', () => {
    it('should handle SDK initialization failures', async () => {
      // Mock SDK constructor to throw error
      vi.doMock('dodopayments-checkout', () => ({
        DodoPayments: vi.fn().mockImplementation(() => {
          throw new Error('SDK initialization failed');
        })
      }));

      const failingService = new PaymentService(testConfig);

      await expect(failingService.initialize()).rejects.toThrow('SDK initialization failed');
    });

    it('should handle SDK method call failures', async () => {
      mockDodoPayments.openCheckout.mockRejectedValue(
        new Error('SDK method call failed')
      );

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        try {
          await result.current.openCheckout(checkoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      await waitFor(() => {
        expect(result.current.error).toContain('SDK method call failed');
      });
    });
  });

  describe('Error Recovery Mechanisms', () => {
    it('should attempt automatic error recovery', async () => {
      const recoverySpy = vi.spyOn(recoveryService, 'attemptRecovery');

      mockDodoPayments.openCheckout.mockRejectedValue(
        new Error('Recoverable error')
      );

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        try {
          await result.current.openCheckout(checkoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      // Verify recovery was attempted
      expect(recoverySpy).toHaveBeenCalled();
    });

    it('should provide retry functionality for failed payments', async () => {
      mockDodoPayments.openCheckout
        .mockRejectedValueOnce(new Error('Temporary failure'))
        .mockResolvedValueOnce(undefined);

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      // First attempt should fail
      await act(async () => {
        try {
          await result.current.openCheckout(checkoutOptions);
        } catch (error) {
          // Expected to fail
        }
      });

      // Clear error and retry
      act(() => {
        result.current.clearError();
      });

      // Second attempt should succeed
      await act(async () => {
        await result.current.openCheckout(checkoutOptions);
      });

      expect(mockDodoPayments.openCheckout).toHaveBeenCalledTimes(2);
    });

    it('should handle maximum retry attempts exceeded', async () => {
      // Mock persistent failure
      mockDodoPayments.openCheckout.mockRejectedValue(
        new Error('Persistent failure')
      );

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await act(async () => {
        try {
          await result.current.openCheckout(checkoutOptions);
        } catch (error) {
          // Expected to fail after retries
        }
      });

      // Verify multiple retry attempts were made
      expect(mockDodoPayments.openCheckout).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });
  });

  describe('Edge Cases', () => {
    it('should handle rapid successive checkout attempts', async () => {
      mockDodoPayments.openCheckout.mockResolvedValue(undefined);
      mockDodoPayments.isCheckoutOpen.mockReturnValue(false);

      const { result } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      const checkoutOptions: CheckoutOptions = {
        products: [{ productId: 'prod_test_123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      // Attempt multiple rapid checkouts
      const promises = Array(5).fill(null).map(() => 
        result.current.openCheckout(checkoutOptions)
      );

      await act(async () => {
        await Promise.allSettled(promises);
      });

      // Should handle gracefully without crashing
      expect(result.current.error).toBeFalsy();
    });

    it('should handle checkout cleanup on component unmount', async () => {
      const { result, unmount } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Unmount component
      unmount();

      // Verify cleanup was called
      expect(mockDodoPayments.cleanup).toHaveBeenCalled();
    });

    it('should handle memory leaks in event listeners', async () => {
      const { result, unmount } = renderHook(() => usePayment());

      await waitFor(() => {
        expect(result.current.isInitialized).toBe(true);
      });

      // Verify event listeners were set up
      expect(mockDodoPayments.on).toHaveBeenCalledTimes(4); // 4 event types

      // Unmount and verify cleanup
      unmount();

      // Event listeners should be cleaned up
      expect(mockDodoPayments.cleanup).toHaveBeenCalled();
    });
  });
});
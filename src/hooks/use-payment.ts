import { useState, useEffect, useCallback, useRef } from 'react';
import { PaymentService } from '@/lib/payments/PaymentService';
import { PaymentEventHandler } from '@/lib/payments/PaymentEventHandler';
import type { CheckoutOptions, PaymentEvent } from '@/lib/payments/types';

export interface UsePaymentReturn {
  openCheckout: (options: CheckoutOptions) => Promise<void>;
  closeCheckout: () => void;
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  isInitialized: boolean;
}

// Get the single instance of the PaymentService
const paymentService = PaymentService.getInstance();

export const usePayment = (): UsePaymentReturn => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const loadingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Helper function to reset loading state with timeout fallback
  const resetLoadingState = useCallback(() => {
    setIsLoading(false);
    if (loadingTimeoutRef.current) {
      clearTimeout(loadingTimeoutRef.current);
      loadingTimeoutRef.current = null;
    }
  }, []);
  
  useEffect(() => {
    // We now initialize the singleton instance
    (async () => {
      try {
        await paymentService.initialize();
        setIsInitialized(true);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to initialize payment service';
        console.error('Payment Initialization Error in usePayment hook:', errorMessage);
        setError(errorMessage);
        setIsInitialized(false);
      }
    })();
    
    const eventHandler = new PaymentEventHandler({
      onCheckoutOpened: () => {
        console.log('Checkout opened event received');
        setIsOpen(true);
        resetLoadingState();
      },
      onCheckoutClosed: () => {
        console.log('Checkout closed event received');
        setIsOpen(false);
        resetLoadingState();
      },
      onCheckoutRedirect: () => {
        console.log('Checkout redirect event received');
        setIsOpen(false);
        setIsLoading(true); // Keep loading during redirect
      },
      onCheckoutError: (event) => {
        console.log('Checkout error event received:', event);
        setIsOpen(false);
        resetLoadingState();
        setError(event.data?.error || 'An unknown payment error occurred.');
      },
      onError: (paymentError) => {
        console.log('Payment error received:', paymentError);
        setError(paymentError.message);
        resetLoadingState();
      }
    });

    const listener = async (event: PaymentEvent) => {
      try {
        await eventHandler.handleEvent(event);
      } catch (error) {
        console.error('Error handling payment event:', error);
        setError('Failed to process payment event');
      }
    };
    paymentService.addEventListener('*', listener);

    return () => {
      paymentService.removeEventListener('*', listener);
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
      }
    };
  }, [resetLoadingState]); // Include resetLoadingState in dependencies

  // Separate useEffect for window focus handling to avoid dependency issues
  useEffect(() => {
    const handleWindowFocus = () => {
      // If we're in a loading state but no checkout is actually open, reset
      if (isLoading && !isOpen) {
        console.log('Window focus detected - checking if checkout is still open');
        // Add a small delay to allow any pending events to fire
        setTimeout(() => {
          if (isLoading && !isOpen) {
            console.log('Resetting stuck loading state on window focus');
            resetLoadingState();
          }
        }, 1000);
      }
    };

    window.addEventListener('focus', handleWindowFocus);
    return () => window.removeEventListener('focus', handleWindowFocus);
  }, [isLoading, isOpen, resetLoadingState]);

  const openCheckout = useCallback(async (options: CheckoutOptions) => {
    if (!isInitialized) {
      setError('Payment service is not ready. Please try again in a moment.');
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      
      // Set a timeout fallback to reset loading state if no event is received
      loadingTimeoutRef.current = setTimeout(() => {
        console.warn('Checkout loading timeout - resetting state');
        resetLoadingState();
      }, 10000); // 10 second timeout
      
      await paymentService.openCheckout(options);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to open checkout';
      setError(errorMessage);
      resetLoadingState();
      console.error('usePayment hook caught error on openCheckout:', err);
    }
  }, [isInitialized, resetLoadingState]);

  const closeCheckout = useCallback(() => {
    paymentService.closeCheckout();
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    openCheckout,
    closeCheckout,
    isOpen,
    isLoading,
    error,
    clearError,
    isInitialized
  };
};
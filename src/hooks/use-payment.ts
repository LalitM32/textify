import { useState, useEffect, useCallback, useRef } from 'react';
import { PaymentService } from '@/lib/payments/PaymentService';
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';
import { PaymentEventHandler } from '@/lib/payments/PaymentEventHandler';
import { usePaymentNotifications } from '@/hooks/use-payment-notifications';
import type { 
  CheckoutOptions, 
  PaymentEvent, 
  PaymentError, 
  PaymentConfig 
} from '@/lib/payments/types';

export interface UsePaymentReturn {
  openCheckout: (options: CheckoutOptions) => Promise<void>;
  closeCheckout: () => void;
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  lastPaymentEvent: PaymentEvent | null;
  clearError: () => void;
  isInitialized: boolean;
}

export const usePayment = (): UsePaymentReturn => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastPaymentEvent, setLastPaymentEvent] = useState<PaymentEvent | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const paymentServiceRef = useRef<PaymentService | null>(null);
  const configManagerRef = useRef<ConfigurationManager | null>(null);
  const eventHandlerRef = useRef<PaymentEventHandler | null>(null);

  // Initialize payment notifications
  const {
    showPaymentSuccess,
    showPaymentError,
    showPaymentProcessing,
    showPaymentCancelled
  } = usePaymentNotifications(lastPaymentEvent, error, isLoading);

  // Initialize payment service
  useEffect(() => {
    const initializePaymentService = async () => {
      try {
        // Initialize configuration manager
        configManagerRef.current = new ConfigurationManager();
        
        // Validate configuration
        if (!configManagerRef.current.validateApiKeys()) {
          const errors = configManagerRef.current.getConfigurationErrors();
          throw new Error(`Payment configuration invalid: ${errors.join(', ')}`);
        }

        // Get payment configuration
        const config: PaymentConfig = configManagerRef.current.getPaymentConfig();

        // Initialize payment service
        paymentServiceRef.current = new PaymentService(config);
        await paymentServiceRef.current.initialize();

        // Initialize event handler
        eventHandlerRef.current = new PaymentEventHandler({
          onCheckoutOpened: (event) => {
            setIsOpen(true);
            setIsLoading(false);
            setLastPaymentEvent(event);
          },
          onCheckoutClosed: (event) => {
            setIsOpen(false);
            setIsLoading(false);
            setLastPaymentEvent(event);
          },
          onCheckoutRedirect: (event) => {
            setIsOpen(false);
            setIsLoading(true);
            setLastPaymentEvent(event);
          },
          onCheckoutError: (event) => {
            setIsOpen(false);
            setIsLoading(false);
            setError(event.data?.error || 'Payment error occurred');
            setLastPaymentEvent(event);
          },
          onError: (paymentError) => {
            setError(paymentError.message);
            setIsLoading(false);
          }
        });

        // Set up payment service event listeners
        paymentServiceRef.current.addEventListener('*', (event: PaymentEvent) => {
          eventHandlerRef.current?.handleEvent(event);
        });

        setIsInitialized(true);
      } catch (err) {
        console.error('Failed to initialize payment service:', err);
        setError(err instanceof Error ? err.message : 'Failed to initialize payment service');
        setIsInitialized(false);
      }
    };

    initializePaymentService();

    // Cleanup on unmount
    return () => {
      if (paymentServiceRef.current) {
        paymentServiceRef.current.cleanup();
      }
      if (eventHandlerRef.current) {
        eventHandlerRef.current.clearEventListeners();
      }
    };
  }, []);

  const openCheckout = useCallback(async (options: CheckoutOptions) => {
    if (!paymentServiceRef.current || !isInitialized) {
      setError('Payment service not initialized');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      
      await paymentServiceRef.current.openCheckout(options);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to open checkout';
      setError(errorMessage);
      setIsLoading(false);
      console.error('Failed to open checkout:', err);
    }
  }, [isInitialized]);

  const closeCheckout = useCallback(() => {
    if (paymentServiceRef.current) {
      paymentServiceRef.current.closeCheckout();
    }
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
    lastPaymentEvent,
    clearError,
    isInitialized
  };
};
import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { CheckCircle, XCircle, Loader2, AlertCircle } from 'lucide-react';
import type { PaymentEvent } from '@/lib/payments/types';

export interface PaymentNotificationOptions {
  showProcessing?: boolean;
  showSuccess?: boolean;
  showError?: boolean;
  showCancelled?: boolean;
  duration?: number;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'top-center' | 'bottom-center';
}

export const usePaymentNotifications = (
  paymentEvent: PaymentEvent | null,
  error: string | null,
  isLoading: boolean,
  options: PaymentNotificationOptions = {}
) => {
  const {
    showProcessing = true,
    showSuccess = true,
    showError = true,
    showCancelled = true,
    duration = 4000
  } = options;

  // Handle payment events
  useEffect(() => {
    if (!paymentEvent) return;

    switch (paymentEvent.event_type) {
      case 'checkout.opened':
        if (showProcessing) {
          toast.loading('Opening secure checkout...', {
            description: 'Redirecting you to payment page',
            duration: 3000,
            icon: <Loader2 size={16} className="animate-spin" />
          });
        }
        break;

      case 'checkout.redirect':
        if (showProcessing) {
          toast.loading('Processing payment...', {
            description: 'Please wait while we confirm your payment',
            duration: 5000,
            icon: <Loader2 size={16} className="animate-spin" />
          });
        }
        break;

      case 'checkout.closed':
        if (showCancelled) {
          toast.info('Checkout cancelled', {
            description: 'You can try again when ready',
            duration: duration,
            icon: <AlertCircle size={16} />
          });
        }
        break;

      case 'checkout.error':
        if (showError) {
          const errorMessage = paymentEvent.data?.error || 'Payment failed';
          toast.error('Payment Error', {
            description: errorMessage,
            duration: duration * 1.5, // Show errors longer
            icon: <XCircle size={16} />,
            action: {
              label: 'Retry',
              onClick: () => {
                // This could trigger a retry action
                console.log('Retry payment requested from notification');
              }
            }
          });
        }
        break;
    }
  }, [paymentEvent, showProcessing, showSuccess, showError, showCancelled, duration]);

  // Handle general errors
  useEffect(() => {
    if (error && showError) {
      toast.error('Payment Error', {
        description: error,
        duration: duration * 1.5,
        icon: <XCircle size={16} />
      });
    }
  }, [error, showError, duration]);

  // Handle loading state changes
  useEffect(() => {
    if (isLoading && showProcessing) {
      const loadingToast = toast.loading('Initializing payment...', {
        description: 'Setting up secure payment processing',
        duration: Infinity // Keep until dismissed
      });

      return () => {
        toast.dismiss(loadingToast);
      };
    }
  }, [isLoading, showProcessing]);

  // Utility functions for manual notifications
  const showPaymentSuccess = (message?: string, description?: string) => {
    if (showSuccess) {
      toast.success(message || 'Payment Successful!', {
        description: description || 'Your payment has been processed successfully',
        duration: duration,
        icon: <CheckCircle size={16} />
      });
    }
  };

  const showPaymentError = (message?: string, description?: string, onRetry?: () => void) => {
    if (showError) {
      toast.error(message || 'Payment Failed', {
        description: description || 'There was an issue processing your payment',
        duration: duration * 1.5,
        icon: <XCircle size={16} />,
        action: onRetry ? {
          label: 'Retry',
          onClick: onRetry
        } : undefined
      });
    }
  };

  const showPaymentProcessing = (message?: string, description?: string) => {
    if (showProcessing) {
      return toast.loading(message || 'Processing Payment...', {
        description: description || 'Please wait while we process your payment',
        duration: 10000,
        icon: <Loader2 size={16} className="animate-spin" />
      });
    }
  };

  const showPaymentCancelled = (message?: string, description?: string) => {
    if (showCancelled) {
      toast.info(message || 'Payment Cancelled', {
        description: description || 'Your payment was cancelled',
        duration: duration,
        icon: <AlertCircle size={16} />
      });
    }
  };

  return {
    showPaymentSuccess,
    showPaymentError,
    showPaymentProcessing,
    showPaymentCancelled
  };
};
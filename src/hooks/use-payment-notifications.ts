import { useEffect } from 'react';
import { toast } from '@/hooks/use-toast';
import type { PaymentEvent } from '@/lib/payments/types';

export interface UsePaymentNotificationsReturn {
  showPaymentSuccess: (message?: string) => void;
  showPaymentError: (message?: string) => void;
  showPaymentProcessing: (message?: string) => void;
  showPaymentCancelled: (message?: string) => void;
}

export const usePaymentNotifications = (
  lastPaymentEvent: PaymentEvent | null,
  error: string | null,
  isLoading: boolean
): UsePaymentNotificationsReturn => {
  
  // Show notifications based on payment events
  useEffect(() => {
    if (!lastPaymentEvent) return;

    switch (lastPaymentEvent.event_type) {
      case 'checkout.opened':
        toast({
          title: 'Checkout Opened',
          description: 'Complete your payment to continue',
        });
        break;
      
      case 'checkout.closed':
        if (lastPaymentEvent.data?.message !== 'Payment completed successfully') {
          toast({
            title: 'Checkout Closed',
            description: 'Payment was cancelled or closed',
            variant: 'destructive',
          });
        }
        break;
      
      case 'checkout.redirect':
        toast({
          title: 'Processing Payment',
          description: 'Redirecting to complete your payment...',
        });
        break;
      
      case 'checkout.error':
        toast({
          title: 'Payment Error',
          description: lastPaymentEvent.data?.error || 'An error occurred during payment',
          variant: 'destructive',
        });
        break;
    }
  }, [lastPaymentEvent]);

  // Show error notifications
  useEffect(() => {
    if (error) {
      toast({
        title: 'Payment Error',
        description: error,
        variant: 'destructive',
      });
    }
  }, [error]);

  // Show loading notifications
  useEffect(() => {
    if (isLoading) {
      toast({
        title: 'Processing',
        description: 'Please wait while we process your payment...',
      });
    }
  }, [isLoading]);

  const showPaymentSuccess = (message = 'Payment completed successfully!') => {
    toast({
      title: 'Payment Successful',
      description: message,
    });
  };

  const showPaymentError = (message = 'Payment failed. Please try again.') => {
    toast({
      title: 'Payment Failed',
      description: message,
      variant: 'destructive',
    });
  };

  const showPaymentProcessing = (message = 'Processing your payment...') => {
    toast({
      title: 'Processing Payment',
      description: message,
    });
  };

  const showPaymentCancelled = (message = 'Payment was cancelled.') => {
    toast({
      title: 'Payment Cancelled',
      description: message,
      variant: 'destructive',
    });
  };

  return {
    showPaymentSuccess,
    showPaymentError,
    showPaymentProcessing,
    showPaymentCancelled,
  };
};
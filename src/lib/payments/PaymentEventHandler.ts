import type { CheckoutEvent, PaymentEvent, PaymentError, PaymentEventHandlers } from './types';
import { SubscriptionWebhookHandler } from '@/lib/subscription/WebhookHandler';
import { toast } from 'sonner';

export class PaymentEventHandler {
  private handlers: PaymentEventHandlers;

  constructor(handlers: PaymentEventHandlers) {
    this.handlers = handlers;
  }

  public async handleEvent(event: PaymentEvent): Promise<void> {
    try {
      console.log('PaymentEventHandler received event:', event.event_type, event.data);
      
      switch (event.event_type) {
        case 'checkout.opened':
          console.log('Handling checkout.opened event');
          this.handlers.onCheckoutOpened(event);
          break;
        case 'checkout.closed':
          console.log('Handling checkout.closed event');
          this.handlers.onCheckoutClosed(event);
          break;
        case 'checkout.redirect':
          console.log('Handling checkout.redirect event');
          this.handlers.onCheckoutRedirect(event);
          break;
        case 'checkout.error':
          console.log('Handling checkout.error event');
          // 1. We create a fallback `data` object to prevent crashes if `event.data` is null or undefined.
          const errorData = event.data || {};

          // 2. We safely find the error message from multiple possible locations.
          const errorMessage =
            errorData.error || // The most likely place for the message
            (errorData.details && errorData.details.message) ||
            'An unknown error occurred during checkout.';

          // 3. We construct a new, robust error event that we know is correctly formatted.
          const robustErrorEvent: PaymentEvent = {
            event_type: 'checkout.error',
            data: {
              ...errorData, // Keep original data if it exists
              error: errorMessage, // Ensure the 'error' property is set
            },
          };

          // 4. We call the onCheckoutError handler with our safe, robust event.
          this.handlers.onCheckoutError(robustErrorEvent);
          
          // Also call the general onError handler
          const paymentError: PaymentError = {
            type: 'SDK_ERROR',
            message: errorMessage,
            code: errorData.code || 'CHECKOUT_ERROR',
            details: errorData,
          };
          this.handlers.onError(paymentError);
          break;
        case 'payment.succeeded':
          console.log('Handling payment.succeeded event');
          await this.handlePaymentSuccess(event);
          break;
        case 'subscription.active':
        case 'subscription.renewed':
        case 'subscription.cancelled':
        case 'subscription.expired':
          console.log('Handling subscription event:', event.event_type);
          await this.handleSubscriptionEvent(event);
          break;
        default:
          console.warn('Unhandled payment event type:', event.event_type);
          break;
      }
    } catch (err) {
      // This is a failsafe for if our *own* handler logic has a bug.
      console.error('Error within PaymentEventHandler itself:', err);
      const internalError: PaymentError = {
        type: 'EVENT_HANDLING_ERROR',
        message: 'Failed to process a payment event internally.',
        code: 'INTERNAL_HANDLER_FAILURE',
        details: { originalEvent: event, handlerError: err instanceof Error ? err.message : String(err) },
      };
      this.handlers.onError(internalError);
    }
  }

  private async handlePaymentSuccess(event: PaymentEvent): Promise<void> {
    try {
      // Process the webhook event to update subscription status
      await SubscriptionWebhookHandler.processWebhookEvent({
        type: event.event_type,
        data: event.data || {}
      });

      toast.success('Payment successful! Your subscription has been activated.');
      
      // Call the checkout closed handler to update UI state
      this.handlers.onCheckoutClosed(event);
    } catch (error) {
      console.error('Error processing payment success:', error);
      toast.error('Payment was successful, but there was an issue activating your subscription. Please contact support.');
    }
  }

  private async handleSubscriptionEvent(event: PaymentEvent): Promise<void> {
    try {
      // Process the webhook event to update subscription status
      await SubscriptionWebhookHandler.processWebhookEvent({
        type: event.event_type,
        data: event.data || {}
      });

      // Show appropriate toast message
      switch (event.event_type) {
        case 'subscription.active':
          toast.success('Your subscription has been activated!');
          break;
        case 'subscription.renewed':
          toast.success('Your subscription has been renewed!');
          break;
        case 'subscription.cancelled':
          toast.info('Your subscription has been cancelled.');
          break;
        case 'subscription.expired':
          toast.warning('Your subscription has expired.');
          break;
      }
    } catch (error) {
      console.error('Error processing subscription event:', error);
      toast.error('There was an issue updating your subscription status. Please contact support.');
    }
  }

  public clearEventListeners(): void {
    // If you need to clear listeners, implement the logic here.
    // For now, this can be a placeholder.
  }
}
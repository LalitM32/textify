import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PaymentEventHandler, type PaymentEventHandlerOptions } from '../PaymentEventHandler';
import type { PaymentEvent, PaymentError } from '../types';

describe('PaymentEventHandler', () => {
  let eventHandler: PaymentEventHandler;
  let mockOptions: PaymentEventHandlerOptions;

  beforeEach(() => {
    mockOptions = {
      onCheckoutOpened: vi.fn(),
      onCheckoutClosed: vi.fn(),
      onCheckoutRedirect: vi.fn(),
      onCheckoutError: vi.fn(),
      onError: vi.fn()
    };
    
    eventHandler = new PaymentEventHandler(mockOptions);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with default state', () => {
      const handler = new PaymentEventHandler();
      const state = handler.getState();
      
      expect(state.isCheckoutOpen).toBe(false);
      expect(state.isLoading).toBe(false);
      expect(state.lastEvent).toBe(null);
      expect(state.error).toBe(null);
      expect(state.paymentId).toBe(null);
    });

    it('should initialize with provided options', () => {
      const state = eventHandler.getState();
      expect(state).toBeDefined();
    });
  });

  describe('handleEvent', () => {
    it('should handle checkout.opened event', () => {
      const event: PaymentEvent = {
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      };

      eventHandler.handleEvent(event);
      
      const state = eventHandler.getState();
      expect(state.isCheckoutOpen).toBe(true);
      expect(state.isLoading).toBe(false);
      expect(state.lastEvent).toEqual(event);
      expect(mockOptions.onCheckoutOpened).toHaveBeenCalledWith(event);
    });

    it('should handle checkout.closed event', () => {
      // First open checkout
      eventHandler.handleEvent({
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      });

      const closeEvent: PaymentEvent = {
        event_type: 'checkout.closed',
        data: { message: 'Checkout closed' }
      };

      eventHandler.handleEvent(closeEvent);
      
      const state = eventHandler.getState();
      expect(state.isCheckoutOpen).toBe(false);
      expect(state.isLoading).toBe(false);
      expect(state.paymentId).toBe(null);
      expect(state.lastEvent).toEqual(closeEvent);
      expect(mockOptions.onCheckoutClosed).toHaveBeenCalledWith(closeEvent);
    });

    it('should handle checkout.redirect event', () => {
      const event: PaymentEvent = {
        event_type: 'checkout.redirect',
        data: { paymentId: 'payment_123', message: 'Redirecting to success page' }
      };

      eventHandler.handleEvent(event);
      
      const state = eventHandler.getState();
      expect(state.isCheckoutOpen).toBe(false);
      expect(state.isLoading).toBe(true);
      expect(state.paymentId).toBe('payment_123');
      expect(state.lastEvent).toEqual(event);
      expect(mockOptions.onCheckoutRedirect).toHaveBeenCalledWith(event);
    });

    it('should handle checkout.error event', () => {
      const event: PaymentEvent = {
        event_type: 'checkout.error',
        data: { error: 'Payment failed', message: 'Card declined' }
      };

      eventHandler.handleEvent(event);
      
      const state = eventHandler.getState();
      expect(state.isCheckoutOpen).toBe(false);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeDefined();
      expect(state.error?.message).toBe('Payment failed');
      expect(state.lastEvent).toEqual(event);
      expect(mockOptions.onCheckoutError).toHaveBeenCalledWith(event);
    });

    it('should handle invalid events gracefully', () => {
      const invalidEvent = { invalid: 'event' } as any;

      eventHandler.handleEvent(invalidEvent);
      
      const state = eventHandler.getState();
      expect(state.error).toBeDefined();
      expect(state.error?.type).toBe('SDK_ERROR');
      expect(mockOptions.onError).toHaveBeenCalled();
    });
  });

  describe('event validation', () => {
    it('should reject events without event_type', () => {
      const invalidEvent = { data: { message: 'test' } } as any;
      
      eventHandler.handleEvent(invalidEvent);
      
      const state = eventHandler.getState();
      expect(state.error).toBeDefined();
      expect(state.error?.message).toContain('Missing event_type');
    });

    it('should reject events with invalid event_type', () => {
      const invalidEvent = { event_type: 'invalid.event' } as any;
      
      eventHandler.handleEvent(invalidEvent);
      
      const state = eventHandler.getState();
      expect(state.error).toBeDefined();
      expect(state.error?.message).toContain('Unknown event_type');
    });

    it('should reject checkout.error events without error data', () => {
      const invalidEvent: PaymentEvent = {
        event_type: 'checkout.error',
        data: { message: 'Error occurred' }
      };
      
      eventHandler.handleEvent(invalidEvent);
      
      const state = eventHandler.getState();
      expect(state.error).toBeDefined();
      expect(state.error?.message).toContain('must include error data');
    });
  });

  describe('event listeners', () => {
    it('should add and notify event listeners', () => {
      const listener = vi.fn();
      eventHandler.addEventListener('checkout.opened', listener);

      const event: PaymentEvent = {
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      };

      eventHandler.handleEvent(event);
      
      expect(listener).toHaveBeenCalledWith(event);
    });

    it('should remove event listeners', () => {
      const listener = vi.fn();
      eventHandler.addEventListener('checkout.opened', listener);
      eventHandler.removeEventListener('checkout.opened', listener);

      const event: PaymentEvent = {
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      };

      eventHandler.handleEvent(event);
      
      // Listener should not be called since it was removed
      expect(listener).not.toHaveBeenCalled();
      // But the option handler should still be called
      expect(mockOptions.onCheckoutOpened).toHaveBeenCalledWith(event);
    });

    it('should clear all event listeners', () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();
      
      eventHandler.addEventListener('checkout.opened', listener1);
      eventHandler.addEventListener('checkout.closed', listener2);
      eventHandler.clearEventListeners();

      const openEvent: PaymentEvent = {
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      };

      const closeEvent: PaymentEvent = {
        event_type: 'checkout.closed',
        data: { message: 'Checkout closed' }
      };

      eventHandler.handleEvent(openEvent);
      eventHandler.handleEvent(closeEvent);
      
      expect(listener1).not.toHaveBeenCalled();
      expect(listener2).not.toHaveBeenCalled();
    });

    it('should handle listener errors gracefully', () => {
      const faultyListener = vi.fn().mockImplementation(() => {
        throw new Error('Listener error');
      });
      
      eventHandler.addEventListener('checkout.opened', faultyListener);

      const event: PaymentEvent = {
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      };

      // Should not throw despite listener error
      expect(() => eventHandler.handleEvent(event)).not.toThrow();
      
      const state = eventHandler.getState();
      expect(state.isCheckoutOpen).toBe(true); // State should still be updated
    });
  });

  describe('state management', () => {
    it('should reset state correctly', () => {
      // Set some state
      eventHandler.handleEvent({
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      });

      eventHandler.setLoading(true);
      
      let state = eventHandler.getState();
      expect(state.isCheckoutOpen).toBe(true);
      expect(state.isLoading).toBe(true);

      // Reset state
      eventHandler.reset();
      
      state = eventHandler.getState();
      expect(state.isCheckoutOpen).toBe(false);
      expect(state.isLoading).toBe(false);
      expect(state.lastEvent).toBe(null);
      expect(state.error).toBe(null);
      expect(state.paymentId).toBe(null);
    });

    it('should manage loading state', () => {
      eventHandler.setLoading(true);
      expect(eventHandler.getState().isLoading).toBe(true);

      eventHandler.setLoading(false);
      expect(eventHandler.getState().isLoading).toBe(false);
    });

    it('should manage error state', () => {
      // Trigger an error
      eventHandler.handleEvent({
        event_type: 'checkout.error',
        data: { error: 'Test error' }
      });

      expect(eventHandler.getLastError()).toBeDefined();
      expect(eventHandler.getLastError()?.message).toBe('Test error');

      eventHandler.clearError();
      expect(eventHandler.getLastError()).toBe(null);
    });
  });

  describe('utility methods', () => {
    it('should check if checkout is open', () => {
      expect(eventHandler.isCheckoutOpen()).toBe(false);

      eventHandler.handleEvent({
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      });

      expect(eventHandler.isCheckoutOpen()).toBe(true);
    });

    it('should get payment ID', () => {
      expect(eventHandler.getPaymentId()).toBe(null);

      eventHandler.handleEvent({
        event_type: 'checkout.redirect',
        data: { paymentId: 'payment_123' }
      });

      expect(eventHandler.getPaymentId()).toBe('payment_123');
    });

    it('should update options', () => {
      const newOnError = vi.fn();
      eventHandler.updateOptions({ onError: newOnError });

      // Trigger an error to test new option
      eventHandler.handleEvent({
        event_type: 'checkout.error',
        data: { error: 'Test error' }
      });

      expect(newOnError).toHaveBeenCalled();
    });
  });

  describe('event statistics', () => {
    it('should provide event statistics', () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();
      
      eventHandler.addEventListener('checkout.opened', listener1);
      eventHandler.addEventListener('checkout.opened', listener2);
      eventHandler.addEventListener('checkout.closed', listener1);

      const stats = eventHandler.getEventStatistics();
      
      expect(stats.hasActiveListeners).toBe(true);
      // Note: checkout.opened has 3 listeners (2 added + 1 from options), checkout.closed has 2 (1 added + 1 from options)
      expect(stats.eventsByType['checkout.opened']).toBe(3);
      expect(stats.eventsByType['checkout.closed']).toBe(2);
    });

    it('should track last event time', () => {
      let stats = eventHandler.getEventStatistics();
      expect(stats.lastEventTime).toBe(null);

      eventHandler.handleEvent({
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      });

      stats = eventHandler.getEventStatistics();
      expect(stats.lastEventTime).toBeInstanceOf(Date);
    });
  });

  describe('error handling', () => {
    it('should handle errors in option handlers gracefully', () => {
      const faultyHandler = vi.fn().mockImplementation(() => {
        throw new Error('Handler error');
      });

      const handler = new PaymentEventHandler({
        onError: faultyHandler
      });

      // Trigger an error that would call the faulty handler
      handler.handleEvent({
        event_type: 'checkout.error',
        data: { error: 'Test error' }
      });

      // Should not throw despite handler error
      expect(() => handler.getState()).not.toThrow();
    });

    it('should create proper error objects', () => {
      eventHandler.handleEvent({
        event_type: 'checkout.error',
        data: { error: 'Payment declined' }
      });

      const error = eventHandler.getLastError();
      expect(error).toBeDefined();
      expect(error?.type).toBe('PAYMENT_DECLINED');
      expect(error?.message).toBe('Payment declined');
      expect(error?.code).toBe('CHECKOUT_ERROR');
      expect(error?.timestamp).toBeInstanceOf(Date);
      expect(error?.details).toBeDefined();
    });
  });

  describe('integration scenarios', () => {
    it('should handle complete payment flow', () => {
      // 1. Checkout opens
      eventHandler.handleEvent({
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      });

      expect(eventHandler.isCheckoutOpen()).toBe(true);
      expect(eventHandler.getState().isLoading).toBe(false);

      // 2. Payment succeeds and redirects
      eventHandler.handleEvent({
        event_type: 'checkout.redirect',
        data: { paymentId: 'payment_123' }
      });

      expect(eventHandler.isCheckoutOpen()).toBe(false);
      expect(eventHandler.getState().isLoading).toBe(true);
      expect(eventHandler.getPaymentId()).toBe('payment_123');

      // Verify all handlers were called
      expect(mockOptions.onCheckoutOpened).toHaveBeenCalled();
      expect(mockOptions.onCheckoutRedirect).toHaveBeenCalled();
    });

    it('should handle payment failure flow', () => {
      // 1. Checkout opens
      eventHandler.handleEvent({
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      });

      // 2. Payment fails
      eventHandler.handleEvent({
        event_type: 'checkout.error',
        data: { error: 'Card declined' }
      });

      expect(eventHandler.isCheckoutOpen()).toBe(false);
      expect(eventHandler.getState().isLoading).toBe(false);
      expect(eventHandler.getLastError()).toBeDefined();
      expect(eventHandler.getLastError()?.message).toBe('Card declined');

      // Verify handlers were called
      expect(mockOptions.onCheckoutOpened).toHaveBeenCalled();
      expect(mockOptions.onCheckoutError).toHaveBeenCalled();
      expect(mockOptions.onError).toHaveBeenCalled();
    });

    it('should handle checkout cancellation flow', () => {
      // 1. Checkout opens
      eventHandler.handleEvent({
        event_type: 'checkout.opened',
        data: { message: 'Checkout opened' }
      });

      // 2. User closes checkout
      eventHandler.handleEvent({
        event_type: 'checkout.closed',
        data: { message: 'User cancelled' }
      });

      expect(eventHandler.isCheckoutOpen()).toBe(false);
      expect(eventHandler.getState().isLoading).toBe(false);
      expect(eventHandler.getPaymentId()).toBe(null);

      // Verify handlers were called
      expect(mockOptions.onCheckoutOpened).toHaveBeenCalled();
      expect(mockOptions.onCheckoutClosed).toHaveBeenCalled();
    });
  });
});
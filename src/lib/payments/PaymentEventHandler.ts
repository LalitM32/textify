import type { PaymentEvent, PaymentError, PaymentErrorType } from './types';

export interface PaymentEventHandlerOptions {
  onCheckoutOpened?: (event: PaymentEvent) => void;
  onCheckoutClosed?: (event: PaymentEvent) => void;
  onCheckoutRedirect?: (event: PaymentEvent) => void;
  onCheckoutError?: (event: PaymentEvent) => void;
  onError?: (error: PaymentError) => void;
}

export interface PaymentEventState {
  isCheckoutOpen: boolean;
  isLoading: boolean;
  lastEvent: PaymentEvent | null;
  error: PaymentError | null;
  paymentId: string | null;
}

export class PaymentEventHandler {
  private state: PaymentEventState;
  private options: PaymentEventHandlerOptions;
  private eventListeners: Map<string, Set<(event: PaymentEvent) => void>>;

  constructor(options: PaymentEventHandlerOptions = {}) {
    this.options = options;
    this.state = {
      isCheckoutOpen: false,
      isLoading: false,
      lastEvent: null,
      error: null,
      paymentId: null
    };
    this.eventListeners = new Map();
    
    this.initializeEventListeners();
  }

  /**
   * Get the current payment event state
   */
  public getState(): PaymentEventState {
    return { ...this.state };
  }

  /**
   * Handle a payment event
   */
  public handleEvent(event: PaymentEvent): void {
    try {
      this.validateEvent(event);
      this.updateState(event);
      this.processEvent(event);
      this.notifyListeners(event);
    } catch (error) {
      const paymentError = this.createError(
        'SDK_ERROR',
        `Failed to handle payment event: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'EVENT_HANDLING_ERROR',
        { originalEvent: event, error }
      );
      this.handleError(paymentError);
    }
  }

  /**
   * Add an event listener for a specific event type
   */
  public addEventListener(eventType: PaymentEvent['event_type'], listener: (event: PaymentEvent) => void): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    this.eventListeners.get(eventType)!.add(listener);
  }

  /**
   * Remove an event listener
   */
  public removeEventListener(eventType: PaymentEvent['event_type'], listener: (event: PaymentEvent) => void): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.delete(listener);
      if (listeners.size === 0) {
        this.eventListeners.delete(eventType);
      }
    }
  }

  /**
   * Clear all event listeners
   */
  public clearEventListeners(): void {
    this.eventListeners.clear();
  }

  /**
   * Reset the event handler state
   */
  public reset(): void {
    this.state = {
      isCheckoutOpen: false,
      isLoading: false,
      lastEvent: null,
      error: null,
      paymentId: null
    };
  }

  /**
   * Set loading state
   */
  public setLoading(isLoading: boolean): void {
    this.state.isLoading = isLoading;
  }

  /**
   * Get the last error
   */
  public getLastError(): PaymentError | null {
    return this.state.error;
  }

  /**
   * Clear the current error
   */
  public clearError(): void {
    this.state.error = null;
  }

  /**
   * Check if checkout is currently open
   */
  public isCheckoutOpen(): boolean {
    return this.state.isCheckoutOpen;
  }

  /**
   * Get the current payment ID
   */
  public getPaymentId(): string | null {
    return this.state.paymentId;
  }

  /**
   * Update event handler options
   */
  public updateOptions(options: Partial<PaymentEventHandlerOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Initialize default event listeners based on options
   */
  private initializeEventListeners(): void {
    if (this.options.onCheckoutOpened) {
      this.addEventListener('checkout.opened', this.options.onCheckoutOpened);
    }
    if (this.options.onCheckoutClosed) {
      this.addEventListener('checkout.closed', this.options.onCheckoutClosed);
    }
    if (this.options.onCheckoutRedirect) {
      this.addEventListener('checkout.redirect', this.options.onCheckoutRedirect);
    }
    if (this.options.onCheckoutError) {
      this.addEventListener('checkout.error', this.options.onCheckoutError);
    }
  }

  /**
   * Validate a payment event
   */
  private validateEvent(event: PaymentEvent): void {
    if (!event || typeof event !== 'object') {
      throw new Error('Invalid event: Event must be an object');
    }

    if (!event.event_type) {
      throw new Error('Invalid event: Missing event_type');
    }

    const validEventTypes: PaymentEvent['event_type'][] = [
      'checkout.opened',
      'checkout.closed',
      'checkout.redirect',
      'checkout.error'
    ];

    if (!validEventTypes.includes(event.event_type)) {
      throw new Error(`Invalid event: Unknown event_type '${event.event_type}'`);
    }

    // Validate event data based on event type
    if (event.event_type === 'checkout.error' && !event.data?.error) {
      throw new Error('Invalid event: checkout.error events must include error data');
    }

    if (event.event_type === 'checkout.redirect' && !event.data?.paymentId) {
      throw new Error('Invalid event: checkout.redirect events should include paymentId');
    }
  }

  /**
   * Update internal state based on event
   */
  private updateState(event: PaymentEvent): void {
    this.state.lastEvent = event;
    this.state.error = null; // Clear previous errors on new events

    switch (event.event_type) {
      case 'checkout.opened':
        this.state.isCheckoutOpen = true;
        this.state.isLoading = false;
        break;

      case 'checkout.closed':
        this.state.isCheckoutOpen = false;
        this.state.isLoading = false;
        this.state.paymentId = null;
        break;

      case 'checkout.redirect':
        this.state.isCheckoutOpen = false;
        this.state.isLoading = true;
        if (event.data?.paymentId) {
          this.state.paymentId = event.data.paymentId;
        }
        break;

      case 'checkout.error':
        this.state.isCheckoutOpen = false;
        this.state.isLoading = false;
        if (event.data?.error) {
          this.state.error = this.createError(
            'PAYMENT_DECLINED',
            event.data.error,
            'CHECKOUT_ERROR',
            { originalEvent: event }
          );
        }
        break;
    }
  }

  /**
   * Process event with specific business logic
   */
  private processEvent(event: PaymentEvent): void {
    switch (event.event_type) {
      case 'checkout.opened':
        this.handleCheckoutOpened(event);
        break;

      case 'checkout.closed':
        this.handleCheckoutClosed(event);
        break;

      case 'checkout.redirect':
        this.handleCheckoutRedirect(event);
        break;

      case 'checkout.error':
        this.handleCheckoutError(event);
        break;
    }
  }

  /**
   * Handle checkout opened event
   */
  private handleCheckoutOpened(event: PaymentEvent): void {
    // Log successful checkout opening
    console.log('Checkout opened successfully', event);
    
    // Additional business logic can be added here
    // For example: analytics tracking, UI updates, etc.
  }

  /**
   * Handle checkout closed event
   */
  private handleCheckoutClosed(event: PaymentEvent): void {
    // Log checkout closure
    console.log('Checkout closed', event);
    
    // Additional business logic can be added here
    // For example: cleanup, analytics tracking, etc.
  }

  /**
   * Handle checkout redirect event
   */
  private handleCheckoutRedirect(event: PaymentEvent): void {
    // Log successful payment redirect
    console.log('Payment redirect initiated', event);
    
    // Additional business logic can be added here
    // For example: prepare success page, analytics tracking, etc.
  }

  /**
   * Handle checkout error event
   */
  private handleCheckoutError(event: PaymentEvent): void {
    // Log checkout error
    console.error('Checkout error occurred', event);
    
    // Create and handle payment error
    if (event.data?.error) {
      const paymentError = this.createError(
        'PAYMENT_DECLINED',
        event.data.error,
        'CHECKOUT_ERROR',
        { originalEvent: event }
      );
      this.handleError(paymentError);
    }
  }

  /**
   * Notify all registered listeners for an event type
   */
  private notifyListeners(event: PaymentEvent): void {
    const listeners = this.eventListeners.get(event.event_type);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(event);
        } catch (error) {
          console.error(`Error in event listener for ${event.event_type}:`, error);
          // Don't throw here to prevent one bad listener from breaking others
        }
      });
    }
  }

  /**
   * Handle payment errors
   */
  private handleError(error: PaymentError): void {
    this.state.error = error;
    
    // Call error handler if provided
    if (this.options.onError) {
      try {
        this.options.onError(error);
      } catch (handlerError) {
        console.error('Error in error handler:', handlerError);
      }
    }
    
    // Log error for debugging
    console.error('Payment error:', error);
  }

  /**
   * Create a standardized payment error
   */
  private createError(
    type: PaymentErrorType,
    message: string,
    code?: string,
    details?: Record<string, any>
  ): PaymentError {
    return {
      type,
      message,
      code,
      details,
      timestamp: new Date()
    };
  }

  /**
   * Get event statistics for debugging
   */
  public getEventStatistics(): {
    totalEvents: number;
    eventsByType: Record<string, number>;
    lastEventTime: Date | null;
    hasActiveListeners: boolean;
  } {
    const eventsByType: Record<string, number> = {};
    let totalListeners = 0;

    this.eventListeners.forEach((listeners, eventType) => {
      eventsByType[eventType] = listeners.size;
      totalListeners += listeners.size;
    });

    return {
      totalEvents: this.state.lastEvent ? 1 : 0, // This could be enhanced to track all events
      eventsByType,
      lastEventTime: this.state.lastEvent ? new Date() : null,
      hasActiveListeners: totalListeners > 0
    };
  }
}
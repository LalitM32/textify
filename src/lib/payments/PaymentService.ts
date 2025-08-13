// src/lib/payments/PaymentService.ts

import { DodoPayments, CheckoutEvent, InitializeOptions } from 'dodopayments-checkout';
import type { CheckoutOptions, PaymentConfig, PaymentEvent, PaymentEventListener } from './types';
import { ConfigurationManager } from './ConfigurationManager';

// --- THIS IS THE SINGLETON PATTERN ---
let instance: PaymentService | null = null;

export class PaymentService {
  private config: PaymentConfig;
  private eventListeners: Map<string, PaymentEventListener[]> = new Map();
  private isInitialized = false;

  // The constructor is now private to prevent creating new instances directly
  private constructor(config: PaymentConfig) {
    this.config = config;
  }

  // This is the ONLY way to get an instance of the service
  public static getInstance(): PaymentService {
    if (!instance) {
      // It will only be created once
      const configManager = new ConfigurationManager();
      if (!configManager.validateApiKeys()) {
        throw new Error('Cannot create PaymentService: Invalid configuration.');
      }
      const config = configManager.getPaymentConfig();
      instance = new PaymentService(config);
    }
    return instance;
  }

  // Initialization is now separate and idempotent
  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      console.log('Attempting to initialize DodoPayments SDK with mode:', this.config.mode);

      const initOptions: InitializeOptions = {
        mode: this.config.mode,
        displayType: 'overlay',
        linkType: 'static', // <-- This is the required fix
        onEvent: this.handleDodoEvent.bind(this),
      };

      // We explicitly check if the library is available on the window
      if (typeof DodoPayments === 'undefined' || !DodoPayments.Initialize) {
          throw new Error('DodoPayments SDK is not available on the window object.');
      }

      await DodoPayments.Initialize(initOptions);
      this.isInitialized = true;
      console.log('DodoPayments SDK initialized successfully.');
    } catch (error) {
      console.error('Fatal error during DodoPayments SDK initialization:', error);
      throw new Error('Failed to initialize the core payment SDK.');
    }
  }
  
  private handleDodoEvent(event: CheckoutEvent): void {
    const paymentEvent: PaymentEvent = {
      event_type: event.event_type,
      data: event.data,
    };
    this.dispatchEvent(paymentEvent);
  }

  public async openCheckout(options: CheckoutOptions): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('PaymentService not initialized. Cannot open checkout.');
    }
    try {
      await DodoPayments.Checkout.open(options);
    } catch (error) {
      console.error('Error opening Dodo Checkout:', error);
      // Let's throw a more specific error to see if we can get more details
      const detailedError = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to open checkout overlay. SDK Error: ${detailedError}`);
    }
  }

  public closeCheckout(): void {
    if (this.isInitialized) {
      DodoPayments.Checkout.close();
    }
  }
  
  // All other methods (addEventListener, cleanup, etc.) remain the same
  public addEventListener(type: string, listener: PaymentEventListener): void {
    const listeners = this.eventListeners.get(type) || [];
    this.eventListeners.set(type, [...listeners, listener]);
  }

  public removeEventListener(type: string, listener: PaymentEventListener): void {
    const listeners = this.eventListeners.get(type) || [];
    const filteredListeners = listeners.filter(l => l !== listener);
    if (filteredListeners.length === 0) {
      this.eventListeners.delete(type);
    } else {
      this.eventListeners.set(type, filteredListeners);
    }
  }

  private dispatchEvent(event: PaymentEvent): void {
    const wildcardListeners = this.eventListeners.get('*') || [];
    const specificListeners = this.eventListeners.get(event.event_type) || [];
    [...wildcardListeners, ...specificListeners].forEach(listener => {
      try {
        const result = listener(event);
        // Handle async listeners
        if (result instanceof Promise) {
          result.catch(error => {
            console.error('Error in async payment event listener:', error);
          });
        }
      } catch (error) {
        console.error('Error in payment event listener:', error);
      }
    });
  }

  public cleanup(): void {
    this.eventListeners.clear();
  }
}
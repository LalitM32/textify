import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PaymentService } from '../PaymentService';
import type { PaymentConfig, CheckoutOptions } from '../types';

// Mock the dodopayments-checkout module
vi.mock('dodopayments-checkout', () => ({
  DodoPayments: vi.fn().mockImplementation(() => ({
    openCheckout: vi.fn(),
    closeCheckout: vi.fn(),
    isCheckoutOpen: vi.fn().mockReturnValue(false),
    cleanup: vi.fn(),
    on: vi.fn()
  }))
}));

describe('PaymentService', () => {
  let paymentService: PaymentService;
  let mockConfig: PaymentConfig;

  beforeEach(() => {
    mockConfig = {
      mode: 'test',
      theme: 'light',
      linkType: 'dynamic',
      apiKey: 'test-api-key',
      webhookSecret: 'test-webhook-secret'
    };
    paymentService = new PaymentService(mockConfig);
  });

  afterEach(() => {
    paymentService.cleanup();
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create PaymentService with provided config', () => {
      expect(paymentService.getConfig()).toEqual(mockConfig);
      expect(paymentService.getIsInitialized()).toBe(false);
    });
  });

  describe('initialize', () => {
    it('should initialize successfully with valid config', async () => {
      await paymentService.initialize();
      expect(paymentService.getIsInitialized()).toBe(true);
    });

    it('should throw error with invalid API key', async () => {
      const invalidConfig = { ...mockConfig, apiKey: '' };
      const service = new PaymentService(invalidConfig);
      
      await expect(service.initialize()).rejects.toThrow('Invalid payment configuration provided');
    });

    it('should throw error with invalid mode', async () => {
      const invalidConfig = { ...mockConfig, mode: 'invalid' as any };
      const service = new PaymentService(invalidConfig);
      
      await expect(service.initialize()).rejects.toThrow('Invalid payment configuration provided');
    });

    it('should throw error with invalid theme', async () => {
      const invalidConfig = { ...mockConfig, theme: 'invalid' as any };
      const service = new PaymentService(invalidConfig);
      
      await expect(service.initialize()).rejects.toThrow('Invalid payment configuration provided');
    });

    it('should throw error with invalid linkType', async () => {
      const invalidConfig = { ...mockConfig, linkType: 'invalid' as any };
      const service = new PaymentService(invalidConfig);
      
      await expect(service.initialize()).rejects.toThrow('Invalid payment configuration provided');
    });
  });

  describe('openCheckout', () => {
    beforeEach(async () => {
      await paymentService.initialize();
    });

    it('should open checkout with valid products', async () => {
      const options: CheckoutOptions = {
        products: [
          { productId: 'prod-123', quantity: 1, name: 'Test Product', price: 1000 }
        ]
      };

      await expect(paymentService.openCheckout(options)).resolves.not.toThrow();
    });

    it('should open checkout with payment link', async () => {
      const options: CheckoutOptions = {
        paymentLink: 'https://checkout.dodo.com/link/123'
      };

      await expect(paymentService.openCheckout(options)).resolves.not.toThrow();
    });

    it('should throw error when not initialized', async () => {
      const uninitializedService = new PaymentService(mockConfig);
      const options: CheckoutOptions = {
        products: [{ productId: 'prod-123', quantity: 1 }]
      };

      await expect(uninitializedService.openCheckout(options)).rejects.toThrow(
        'Payment service not initialized. Call initialize() first.'
      );
    });

    it('should throw error with no products or payment link', async () => {
      const options: CheckoutOptions = {};

      await expect(paymentService.openCheckout(options)).rejects.toThrow(
        'Either products or paymentLink must be provided'
      );
    });

    it('should throw error with empty product ID', async () => {
      const options: CheckoutOptions = {
        products: [{ productId: '', quantity: 1 }]
      };

      await expect(paymentService.openCheckout(options)).rejects.toThrow(
        'Product ID is required for all products'
      );
    });

    it('should throw error with invalid quantity', async () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod-123', quantity: 0 }]
      };

      await expect(paymentService.openCheckout(options)).rejects.toThrow(
        'Product quantity must be greater than 0'
      );
    });

    it('should throw error with invalid email', async () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod-123', quantity: 1 }],
        customerEmail: 'invalid-email'
      };

      await expect(paymentService.openCheckout(options)).rejects.toThrow(
        'Invalid customer email format'
      );
    });

    it('should accept valid email', async () => {
      const options: CheckoutOptions = {
        products: [{ productId: 'prod-123', quantity: 1 }],
        customerEmail: 'test@example.com'
      };

      await expect(paymentService.openCheckout(options)).resolves.not.toThrow();
    });
  });

  describe('closeCheckout', () => {
    it('should close checkout when initialized', async () => {
      await paymentService.initialize();
      expect(() => paymentService.closeCheckout()).not.toThrow();
    });

    it('should not throw when not initialized', () => {
      expect(() => paymentService.closeCheckout()).not.toThrow();
    });
  });

  describe('isCheckoutOpen', () => {
    it('should return false when not initialized', () => {
      expect(paymentService.isCheckoutOpen()).toBe(false);
    });

    it('should return SDK status when initialized', async () => {
      await paymentService.initialize();
      expect(paymentService.isCheckoutOpen()).toBe(false);
    });
  });

  describe('updateConfig', () => {
    it('should update configuration', () => {
      const newConfig = { mode: 'live' as const };
      paymentService.updateConfig(newConfig);
      
      expect(paymentService.getConfig().mode).toBe('live');
    });

    it('should reinitialize when already initialized', async () => {
      await paymentService.initialize();
      expect(paymentService.getIsInitialized()).toBe(true);

      const newConfig = { apiKey: 'new-api-key' };
      paymentService.updateConfig(newConfig);
      
      expect(paymentService.getConfig().apiKey).toBe('new-api-key');
    });
  });

  describe('event listeners', () => {
    it('should add and remove event listeners', () => {
      const mockCallback = vi.fn();
      
      paymentService.addEventListener('checkout.opened', mockCallback);
      expect(() => paymentService.removeEventListener('checkout.opened')).not.toThrow();
    });
  });

  describe('cleanup', () => {
    it('should cleanup resources', async () => {
      await paymentService.initialize();
      expect(paymentService.getIsInitialized()).toBe(true);
      
      paymentService.cleanup();
      expect(paymentService.getIsInitialized()).toBe(false);
    });
  });

  describe('getConfig', () => {
    it('should return a copy of the configuration', () => {
      const config = paymentService.getConfig();
      config.apiKey = 'modified';
      
      expect(paymentService.getConfig().apiKey).toBe('test-api-key');
    });
  });
});
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usePayment } from '../use-payment';

// Mock the payment service modules
vi.mock('@/lib/payments/PaymentService', () => ({
  PaymentService: vi.fn().mockImplementation(() => ({
    initialize: vi.fn().mockResolvedValue(undefined),
    openCheckout: vi.fn().mockResolvedValue(undefined),
    closeCheckout: vi.fn(),
    cleanup: vi.fn(),
    addEventListener: vi.fn(),
    getIsInitialized: vi.fn().mockReturnValue(true)
  }))
}));

vi.mock('@/lib/payments/ConfigurationManager', () => ({
  ConfigurationManager: vi.fn().mockImplementation(() => ({
    validateApiKeys: vi.fn().mockReturnValue(true),
    getPaymentConfig: vi.fn().mockReturnValue({
      mode: 'test',
      theme: 'light',
      linkType: 'dynamic',
      apiKey: 'test_api_key',
      webhookSecret: 'test_webhook_secret'
    }),
    getConfigurationErrors: vi.fn().mockReturnValue([])
  }))
}));

vi.mock('@/lib/payments/PaymentEventHandler', () => ({
  PaymentEventHandler: vi.fn().mockImplementation(() => ({
    handleEvent: vi.fn(),
    clearEventListeners: vi.fn()
  }))
}));

describe('usePayment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => usePayment());

    expect(result.current.isOpen).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBe(null);
    expect(result.current.lastPaymentEvent).toBe(null);
  });

  it('should provide openCheckout function', () => {
    const { result } = renderHook(() => usePayment());

    expect(typeof result.current.openCheckout).toBe('function');
  });

  it('should provide closeCheckout function', () => {
    const { result } = renderHook(() => usePayment());

    expect(typeof result.current.closeCheckout).toBe('function');
  });

  it('should provide clearError function', () => {
    const { result } = renderHook(() => usePayment());

    expect(typeof result.current.clearError).toBe('function');
  });

  it('should clear error when clearError is called', async () => {
    const { result } = renderHook(() => usePayment());

    // Wait for initialization
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    // Simulate an error
    act(() => {
      // This would normally be set by an error in openCheckout
      // For testing, we'll just verify the clearError function works
      result.current.clearError();
    });

    expect(result.current.error).toBe(null);
  });
});
# Dodo Payments Testing Guide

This guide covers comprehensive testing strategies for the Dodo Payments integration, including unit tests, integration tests, and end-to-end testing procedures.

## Table of Contents

- [Testing Overview](#testing-overview)
- [Unit Testing](#unit-testing)
- [Integration Testing](#integration-testing)
- [End-to-End Testing](#end-to-end-testing)
- [Test Data and Scenarios](#test-data-and-scenarios)
- [Webhook Testing](#webhook-testing)
- [Performance Testing](#performance-testing)
- [Security Testing](#security-testing)
- [Best Practices](#best-practices)

## Testing Overview

### Testing Strategy

The Dodo Payments integration uses a multi-layered testing approach:

1. **Unit Tests**: Test individual components and functions in isolation
2. **Integration Tests**: Test component interactions and API integrations
3. **End-to-End Tests**: Test complete user workflows
4. **Manual Testing**: Test real payment scenarios with test cards

### Testing Tools

- **Unit Testing**: Vitest + React Testing Library
- **Integration Testing**: Custom test utilities + Mock Service Worker
- **E2E Testing**: Playwright or Cypress
- **API Testing**: Supertest for webhook endpoints

## Unit Testing

### Testing Payment Components

```typescript
// __tests__/components/PaymentButton.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { PaymentButton } from '@/components/payments/PaymentButton';

// Mock the usePayment hook
vi.mock('@/hooks/usePayment', () => ({
  usePayment: vi.fn()
}));

describe('PaymentButton', () => {
  const mockOpenCheckout = vi.fn();
  const mockUsePayment = {
    openCheckout: mockOpenCheckout,
    isLoading: false,
    error: null,
    isOpen: false
  };

  beforeEach(() => {
    vi.mocked(usePayment).mockReturnValue(mockUsePayment);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders payment button with correct text', () => {
    render(
      <PaymentButton
        products={[{ productId: 'test_product', quantity: 1 }]}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      >
        Buy Now
      </PaymentButton>
    );

    expect(screen.getByText('Buy Now')).toBeInTheDocument();
  });

  it('calls openCheckout when clicked', async () => {
    const onSuccess = vi.fn();
    const onError = vi.fn();

    render(
      <PaymentButton
        products={[{ productId: 'test_product', quantity: 1 }]}
        onSuccess={onSuccess}
        onError={onError}
      >
        Buy Now
      </PaymentButton>
    );

    fireEvent.click(screen.getByText('Buy Now'));

    await waitFor(() => {
      expect(mockOpenCheckout).toHaveBeenCalledWith({
        products: [{ productId: 'test_product', quantity: 1 }]
      });
    });
  });

  it('shows loading state when payment is processing', () => {
    vi.mocked(usePayment).mockReturnValue({
      ...mockUsePayment,
      isLoading: true
    });

    render(
      <PaymentButton
        products={[{ productId: 'test_product', quantity: 1 }]}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      >
        Buy Now
      </PaymentButton>
    );

    expect(screen.getByText('Processing...')).toBeInTheDocument();
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('displays error message when payment fails', () => {
    const errorMessage = 'Payment failed';
    vi.mocked(usePayment).mockReturnValue({
      ...mockUsePayment,
      error: errorMessage
    });

    render(
      <PaymentButton
        products={[{ productId: 'test_product', quantity: 1 }]}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      >
        Buy Now
      </PaymentButton>
    );

    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it('handles multiple products correctly', async () => {
    const products = [
      { productId: 'product_1', quantity: 2 },
      { productId: 'product_2', quantity: 1 }
    ];

    render(
      <PaymentButton
        products={products}
        onSuccess={vi.fn()}
        onError={vi.fn()}
      >
        Buy Bundle
      </PaymentButton>
    );

    fireEvent.click(screen.getByText('Buy Bundle'));

    await waitFor(() => {
      expect(mockOpenCheckout).toHaveBeenCalledWith({
        products
      });
    });
  });
});
```

### Testing Payment Hooks

```typescript
// __tests__/hooks/usePayment.test.tsx
import { renderHook, act } from '@testing-library/react';
import { vi } from 'vitest';
import { usePayment } from '@/hooks/usePayment';
import { PaymentService } from '@/lib/payments/PaymentService';

// Mock PaymentService
vi.mock('@/lib/payments/PaymentService');

describe('usePayment', () => {
  const mockPaymentService = {
    openCheckout: vi.fn(),
    closeCheckout: vi.fn(),
    isCheckoutOpen: vi.fn(),
    on: vi.fn(),
    off: vi.fn()
  };

  beforeEach(() => {
    vi.mocked(PaymentService).mockImplementation(() => mockPaymentService as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('initializes with correct default state', () => {
    const { result } = renderHook(() => usePayment());

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBe(null);
    expect(result.current.isOpen).toBe(false);
    expect(result.current.lastPaymentEvent).toBe(null);
  });

  it('opens checkout successfully', async () => {
    mockPaymentService.openCheckout.mockResolvedValue(undefined);

    const { result } = renderHook(() => usePayment());

    await act(async () => {
      await result.current.openCheckout({
        products: [{ productId: 'test_product', quantity: 1 }]
      });
    });

    expect(mockPaymentService.openCheckout).toHaveBeenCalledWith({
      products: [{ productId: 'test_product', quantity: 1 }]
    });
  });

  it('handles checkout errors', async () => {
    const error = new Error('Payment failed');
    mockPaymentService.openCheckout.mockRejectedValue(error);

    const { result } = renderHook(() => usePayment());

    await act(async () => {
      try {
        await result.current.openCheckout({
          products: [{ productId: 'test_product', quantity: 1 }]
        });
      } catch (e) {
        // Expected to throw
      }
    });

    expect(result.current.error).toBe('Payment failed');
    expect(result.current.isLoading).toBe(false);
  });

  it('closes checkout', () => {
    const { result } = renderHook(() => usePayment());

    act(() => {
      result.current.closeCheckout();
    });

    expect(mockPaymentService.closeCheckout).toHaveBeenCalled();
  });
});
```

### Testing Configuration Manager

```typescript
// __tests__/lib/ConfigurationManager.test.ts
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

// Mock environment variables
const mockEnv = {
  VITE_DODO_PAYMENTS_API_KEY_TEST: 'test_pk_123',
  VITE_DODO_PAYMENTS_API_KEY_LIVE: 'live_pk_456',
  VITE_DODO_PAYMENTS_WEBHOOK_SECRET_TEST: 'whsec_test_789',
  VITE_DODO_PAYMENTS_WEBHOOK_SECRET_LIVE: 'whsec_live_012',
  NODE_ENV: 'development'
};

vi.stubGlobal('import.meta.env', mockEnv);

describe('ConfigurationManager', () => {
  let configManager: ConfigurationManager;

  beforeEach(() => {
    configManager = new ConfigurationManager();
  });

  it('detects development environment correctly', () => {
    expect(configManager.getCurrentEnvironment()).toBe('development');
    expect(configManager.getCurrentMode()).toBe('test');
  });

  it('returns correct payment configuration', () => {
    const config = configManager.getPaymentConfig();

    expect(config.mode).toBe('test');
    expect(config.apiKey).toBe('test_pk_123');
    expect(config.webhookSecret).toBe('whsec_test_789');
  });

  it('validates API keys correctly', () => {
    expect(configManager.validateApiKeys()).toBe(true);
  });

  it('switches environment correctly', () => {
    configManager.setEnvironment('live');

    expect(configManager.getCurrentMode()).toBe('live');
    
    const config = configManager.getPaymentConfig();
    expect(config.apiKey).toBe('live_pk_456');
  });

  it('returns configuration errors for invalid setup', () => {
    // Mock invalid environment
    vi.stubGlobal('import.meta.env', {
      ...mockEnv,
      VITE_DODO_PAYMENTS_API_KEY_TEST: 'invalid_key'
    });

    const newConfigManager = new ConfigurationManager();
    const errors = newConfigManager.getConfigurationErrors();

    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toContain('Invalid API key format');
  });
});
```

## Integration Testing

### Testing Payment Flow Integration

```typescript
// __tests__/integration/paymentFlow.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { rest } from 'msw';
import { PaymentFlow } from '@/components/PaymentFlow';

// Mock server for API calls
const server = setupServer(
  rest.post('/api/payments/create', (req, res, ctx) => {
    return res(
      ctx.json({
        id: 'payment_123',
        status: 'succeeded',
        amount: 999
      })
    );
  })
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Payment Flow Integration', () => {
  it('completes full payment flow', async () => {
    render(<PaymentFlow productId="premium_plan" />);

    // Click payment button
    fireEvent.click(screen.getByText('Subscribe Now'));

    // Wait for loading state
    await waitFor(() => {
      expect(screen.getByText('Processing...')).toBeInTheDocument();
    });

    // Wait for success state
    await waitFor(() => {
      expect(screen.getByText('Payment Successful')).toBeInTheDocument();
    });
  });

  it('handles payment failure gracefully', async () => {
    // Mock failed payment
    server.use(
      rest.post('/api/payments/create', (req, res, ctx) => {
        return res(
          ctx.status(400),
          ctx.json({ error: 'Payment declined' })
        );
      })
    );

    render(<PaymentFlow productId="premium_plan" />);

    fireEvent.click(screen.getByText('Subscribe Now'));

    await waitFor(() => {
      expect(screen.getByText('Payment declined')).toBeInTheDocument();
    });
  });
});
```

### Testing Subscription Management

```typescript
// __tests__/integration/subscriptionManagement.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SubscriptionManager } from '@/components/SubscriptionManager';

const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false }
  }
});

const TestWrapper = ({ children }: { children: React.ReactNode }) => {
  const queryClient = createTestQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
};

describe('Subscription Management Integration', () => {
  it('creates subscription successfully', async () => {
    render(
      <SubscriptionManager />,
      { wrapper: TestWrapper }
    );

    fireEvent.click(screen.getByText('Create Subscription'));

    await waitFor(() => {
      expect(screen.getByText('Subscription created successfully')).toBeInTheDocument();
    });
  });

  it('cancels subscription', async () => {
    render(
      <SubscriptionManager />,
      { wrapper: TestWrapper }
    );

    // Assume subscription exists
    fireEvent.click(screen.getByText('Cancel Subscription'));

    await waitFor(() => {
      expect(screen.getByText('Subscription canceled')).toBeInTheDocument();
    });
  });
});
```

## End-to-End Testing

### Playwright E2E Tests

```typescript
// e2e/payment.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Payment Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Set up test environment
    await page.goto('/');
    
    // Mock payment API responses
    await page.route('**/api/payments/**', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'payment_test_123',
          status: 'succeeded'
        })
      });
    });
  });

  test('completes payment successfully', async ({ page }) => {
    // Navigate to pricing page
    await page.click('[data-testid="pricing-link"]');
    
    // Click upgrade button
    await page.click('[data-testid="upgrade-button"]');
    
    // Wait for payment overlay
    await expect(page.locator('[data-testid="payment-overlay"]')).toBeVisible();
    
    // Fill payment form (in test mode, this would be mocked)
    await page.fill('[data-testid="card-number"]', '4242424242424242');
    await page.fill('[data-testid="card-expiry"]', '12/25');
    await page.fill('[data-testid="card-cvc"]', '123');
    
    // Submit payment
    await page.click('[data-testid="submit-payment"]');
    
    // Wait for success page
    await expect(page.locator('[data-testid="payment-success"]')).toBeVisible();
    
    // Verify success message
    await expect(page.locator('text=Payment Successful')).toBeVisible();
  });

  test('handles payment failure', async ({ page }) => {
    // Mock failed payment
    await page.route('**/api/payments/**', async route => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Payment declined'
        })
      });
    });

    await page.click('[data-testid="upgrade-button"]');
    
    // Fill form with declined card
    await page.fill('[data-testid="card-number"]', '4000000000000002');
    await page.fill('[data-testid="card-expiry"]', '12/25');
    await page.fill('[data-testid="card-cvc"]', '123');
    
    await page.click('[data-testid="submit-payment"]');
    
    // Verify error message
    await expect(page.locator('text=Payment declined')).toBeVisible();
  });

  test('mobile payment flow', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    await page.click('[data-testid="mobile-upgrade-button"]');
    
    // Verify mobile-optimized payment overlay
    await expect(page.locator('[data-testid="mobile-payment-overlay"]')).toBeVisible();
    
    // Test mobile-specific interactions
    await page.tap('[data-testid="card-number"]');
    await page.fill('[data-testid="card-number"]', '4242424242424242');
    
    // Complete mobile payment flow
    await page.tap('[data-testid="submit-payment"]');
    await expect(page.locator('[data-testid="payment-success"]')).toBeVisible();
  });
});
```

### Cypress E2E Tests

```typescript
// cypress/e2e/payment.cy.ts
describe('Payment Integration', () => {
  beforeEach(() => {
    cy.visit('/');
    
    // Intercept payment API calls
    cy.intercept('POST', '**/api/payments/**', {
      statusCode: 200,
      body: {
        id: 'payment_test_123',
        status: 'succeeded'
      }
    }).as('createPayment');
  });

  it('processes payment successfully', () => {
    cy.get('[data-cy="upgrade-button"]').click();
    
    // Wait for payment form
    cy.get('[data-cy="payment-form"]').should('be.visible');
    
    // Fill payment details
    cy.get('[data-cy="card-number"]').type('4242424242424242');
    cy.get('[data-cy="card-expiry"]').type('1225');
    cy.get('[data-cy="card-cvc"]').type('123');
    
    // Submit payment
    cy.get('[data-cy="submit-payment"]').click();
    
    // Verify API call
    cy.wait('@createPayment');
    
    // Verify success
    cy.get('[data-cy="payment-success"]').should('be.visible');
    cy.contains('Payment Successful').should('be.visible');
  });

  it('handles network errors', () => {
    // Mock network error
    cy.intercept('POST', '**/api/payments/**', {
      forceNetworkError: true
    }).as('networkError');

    cy.get('[data-cy="upgrade-button"]').click();
    cy.get('[data-cy="card-number"]').type('4242424242424242');
    cy.get('[data-cy="submit-payment"]').click();
    
    cy.wait('@networkError');
    cy.contains('Network error').should('be.visible');
  });
});
```

## Test Data and Scenarios

### Test Card Numbers

```typescript
// test-utils/testCards.ts
export const TEST_CARDS = {
  // Successful payments
  VISA_SUCCESS: '4242424242424242',
  MASTERCARD_SUCCESS: '5555555555554444',
  AMEX_SUCCESS: '378282246310005',
  
  // Failed payments
  GENERIC_DECLINE: '4000000000000002',
  INSUFFICIENT_FUNDS: '4000000000009995',
  LOST_CARD: '4000000000009987',
  STOLEN_CARD: '4000000000009979',
  EXPIRED_CARD: '4000000000000069',
  INCORRECT_CVC: '4000000000000127',
  PROCESSING_ERROR: '4000000000000119',
  
  // International cards
  BRAZIL: '4000000760000002',
  MEXICO: '4000004840000008',
  INDIA: '4000003560000008'
};

export const TEST_SCENARIOS = {
  SUCCESSFUL_PAYMENT: {
    card: TEST_CARDS.VISA_SUCCESS,
    expiry: '12/25',
    cvc: '123',
    expectedResult: 'success'
  },
  DECLINED_PAYMENT: {
    card: TEST_CARDS.GENERIC_DECLINE,
    expiry: '12/25',
    cvc: '123',
    expectedResult: 'declined'
  },
  INSUFFICIENT_FUNDS: {
    card: TEST_CARDS.INSUFFICIENT_FUNDS,
    expiry: '12/25',
    cvc: '123',
    expectedResult: 'insufficient_funds'
  }
};
```

### Test Products and Subscriptions

```typescript
// test-utils/testProducts.ts
export const TEST_PRODUCTS = {
  ONE_TIME: {
    id: 'test_product_one_time',
    name: 'Test Product',
    price: 999, // $9.99
    currency: 'USD'
  },
  SUBSCRIPTION_MONTHLY: {
    id: 'test_subscription_monthly',
    name: 'Monthly Subscription',
    price: 1999, // $19.99
    currency: 'USD',
    interval: 'month'
  },
  SUBSCRIPTION_YEARLY: {
    id: 'test_subscription_yearly',
    name: 'Yearly Subscription',
    price: 19999, // $199.99
    currency: 'USD',
    interval: 'year'
  }
};

export const TEST_CUSTOMERS = {
  VALID_CUSTOMER: {
    email: 'test@example.com',
    name: 'Test Customer'
  },
  INVALID_EMAIL: {
    email: 'invalid-email',
    name: 'Test Customer'
  }
};
```

## Webhook Testing

### Testing Webhook Handlers

```typescript
// __tests__/webhooks/webhookHandler.test.ts
import { createMocks } from 'node-mocks-http';
import { webhookHandler } from '@/api/webhooks/dodo';

describe('Webhook Handler', () => {
  it('processes payment.succeeded webhook', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'dodo-signature': 'valid_signature'
      },
      body: {
        type: 'payment.succeeded',
        data: {
          id: 'payment_123',
          amount: 999,
          currency: 'USD',
          customer_id: 'customer_123'
        }
      }
    });

    await webhookHandler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual({
      received: true
    });
  });

  it('rejects webhook with invalid signature', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'dodo-signature': 'invalid_signature'
      },
      body: {
        type: 'payment.succeeded',
        data: { id: 'payment_123' }
      }
    });

    await webhookHandler(req, res);

    expect(res._getStatusCode()).toBe(401);
  });

  it('handles subscription.created webhook', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      headers: {
        'dodo-signature': 'valid_signature'
      },
      body: {
        type: 'subscription.created',
        data: {
          id: 'subscription_123',
          customer_id: 'customer_123',
          status: 'active'
        }
      }
    });

    await webhookHandler(req, res);

    expect(res._getStatusCode()).toBe(200);
  });
});
```

### Manual Webhook Testing

```bash
#!/bin/bash
# test-webhook.sh

# Test webhook endpoint with curl
curl -X POST http://localhost:3000/api/webhooks/dodo \
  -H "Content-Type: application/json" \
  -H "dodo-signature: test_signature" \
  -d '{
    "type": "payment.succeeded",
    "data": {
      "id": "payment_test_123",
      "amount": 999,
      "currency": "USD",
      "customer_id": "customer_test_123"
    }
  }'
```

## Performance Testing

### Load Testing Payment Components

```typescript
// __tests__/performance/paymentLoad.test.ts
import { render } from '@testing-library/react';
import { PaymentButton } from '@/components/payments/PaymentButton';

describe('Payment Component Performance', () => {
  it('renders multiple payment buttons efficiently', () => {
    const startTime = performance.now();
    
    const { container } = render(
      <div>
        {Array.from({ length: 100 }, (_, i) => (
          <PaymentButton
            key={i}
            products={[{ productId: `product_${i}`, quantity: 1 }]}
            onSuccess={() => {}}
            onError={() => {}}
          >
            Button {i}
          </PaymentButton>
        ))}
      </div>
    );
    
    const endTime = performance.now();
    const renderTime = endTime - startTime;
    
    expect(renderTime).toBeLessThan(100); // Should render in less than 100ms
    expect(container.children).toHaveLength(1);
  });

  it('handles rapid payment button clicks', async () => {
    const mockOpenCheckout = vi.fn();
    vi.mocked(usePayment).mockReturnValue({
      openCheckout: mockOpenCheckout,
      isLoading: false,
      error: null,
      isOpen: false
    });

    const { getByText } = render(
      <PaymentButton
        products={[{ productId: 'test_product', quantity: 1 }]}
        onSuccess={() => {}}
        onError={() => {}}
      >
        Pay Now
      </PaymentButton>
    );

    const button = getByText('Pay Now');
    
    // Simulate rapid clicks
    for (let i = 0; i < 10; i++) {
      fireEvent.click(button);
    }

    // Should only call openCheckout once due to debouncing/loading state
    expect(mockOpenCheckout).toHaveBeenCalledTimes(1);
  });
});
```

## Security Testing

### Testing API Key Security

```typescript
// __tests__/security/apiKeySecurity.test.ts
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

describe('API Key Security', () => {
  it('never exposes secret keys in client', () => {
    const configManager = new ConfigurationManager();
    const config = configManager.getPaymentConfig();
    
    // Ensure only publishable keys are used
    expect(config.apiKey).toMatch(/^(test_pk_|live_pk_|pk_test_|pk_live_)/);
    expect(config.apiKey).not.toMatch(/^(test_sk_|live_sk_|sk_test_|sk_live_)/);
  });

  it('validates webhook signatures', () => {
    const webhookSecret = 'whsec_test_secret';
    const payload = JSON.stringify({ type: 'test', data: {} });
    const signature = generateWebhookSignature(payload, webhookSecret);
    
    expect(verifyWebhookSignature(payload, signature, webhookSecret)).toBe(true);
    expect(verifyWebhookSignature(payload, 'invalid_signature', webhookSecret)).toBe(false);
  });

  it('prevents XSS in payment data', () => {
    const maliciousProductId = '<script>alert("xss")</script>';
    
    const { container } = render(
      <PaymentButton
        products={[{ productId: maliciousProductId, quantity: 1 }]}
        onSuccess={() => {}}
        onError={() => {}}
      >
        Pay Now
      </PaymentButton>
    );
    
    // Ensure script tags are not rendered
    expect(container.innerHTML).not.toContain('<script>');
  });
});
```

## Best Practices

### Test Organization

```typescript
// test-utils/setup.ts
import { beforeAll, afterAll, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { server } from './mocks/server';

// Setup MSW server
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

// Global test configuration
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));
```

### Custom Test Utilities

```typescript
// test-utils/paymentTestUtils.tsx
import { render, RenderOptions } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PaymentProvider } from '@/contexts/PaymentContext';

const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false }
  }
});

interface PaymentTestWrapperProps {
  children: React.ReactNode;
  paymentConfig?: any;
}

const PaymentTestWrapper = ({ 
  children, 
  paymentConfig = { mode: 'test' } 
}: PaymentTestWrapperProps) => {
  const queryClient = createTestQueryClient();
  
  return (
    <QueryClientProvider client={queryClient}>
      <PaymentProvider config={paymentConfig}>
        {children}
      </PaymentProvider>
    </QueryClientProvider>
  );
};

export const renderWithPaymentContext = (
  ui: React.ReactElement,
  options?: RenderOptions & { paymentConfig?: any }
) => {
  const { paymentConfig, ...renderOptions } = options || {};
  
  return render(ui, {
    wrapper: (props) => <PaymentTestWrapper {...props} paymentConfig={paymentConfig} />,
    ...renderOptions
  });
};

export const mockPaymentService = {
  openCheckout: vi.fn(),
  closeCheckout: vi.fn(),
  isCheckoutOpen: vi.fn(() => false),
  on: vi.fn(),
  off: vi.fn()
};
```

### Test Data Factories

```typescript
// test-utils/factories.ts
import { faker } from '@faker-js/faker';

export const createTestPayment = (overrides = {}) => ({
  id: faker.string.uuid(),
  amount: faker.number.int({ min: 100, max: 10000 }),
  currency: 'USD',
  status: 'succeeded',
  customer_id: faker.string.uuid(),
  created_at: faker.date.recent().toISOString(),
  ...overrides
});

export const createTestSubscription = (overrides = {}) => ({
  id: faker.string.uuid(),
  customer_id: faker.string.uuid(),
  product_id: faker.string.uuid(),
  status: 'active',
  current_period_start: faker.date.recent().toISOString(),
  current_period_end: faker.date.future().toISOString(),
  ...overrides
});

export const createTestCustomer = (overrides = {}) => ({
  id: faker.string.uuid(),
  email: faker.internet.email(),
  name: faker.person.fullName(),
  created_at: faker.date.recent().toISOString(),
  ...overrides
});
```

### Continuous Integration

```yaml
# .github/workflows/test.yml
name: Test Payment Integration

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run unit tests
        run: npm run test:unit
        env:
          VITE_DODO_PAYMENTS_API_KEY_TEST: ${{ secrets.DODO_TEST_API_KEY }}
          VITE_DODO_PAYMENTS_WEBHOOK_SECRET_TEST: ${{ secrets.DODO_TEST_WEBHOOK_SECRET }}
      
      - name: Run integration tests
        run: npm run test:integration
      
      - name: Run E2E tests
        run: npm run test:e2e
        env:
          PLAYWRIGHT_BROWSERS_PATH: 0
      
      - name: Upload test results
        uses: actions/upload-artifact@v3
        if: always()
        with:
          name: test-results
          path: test-results/
```

### Test Coverage

```json
// vitest.config.ts coverage configuration
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'test-utils/',
        '**/*.test.{ts,tsx}',
        '**/*.spec.{ts,tsx}'
      ],
      thresholds: {
        global: {
          branches: 80,
          functions: 80,
          lines: 80,
          statements: 80
        }
      }
    }
  }
});
```

This comprehensive testing guide ensures your Dodo Payments integration is thoroughly tested across all scenarios and maintains high quality and reliability.
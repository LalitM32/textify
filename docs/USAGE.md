# Dodo Payments Usage Guide

This guide provides comprehensive examples and best practices for using the Dodo Payments integration in your React application.

## Table of Contents

- [Quick Start](#quick-start)
- [Payment Components](#payment-components)
- [Subscription Management](#subscription-management)
- [Hooks Usage](#hooks-usage)
- [Error Handling](#error-handling)
- [Advanced Usage](#advanced-usage)
- [Testing](#testing)
- [Best Practices](#best-practices)

## Quick Start

### Basic Payment Button

The simplest way to add payments to your app:

```tsx
import { PaymentButton } from '@/components/payments/PaymentButton';

function ProductPage() {
  return (
    <div>
      <h1>Premium Plan</h1>
      <p>Unlock all features for $9.99/month</p>
      
      <PaymentButton
        products={[{
          productId: 'premium_plan_monthly',
          quantity: 1
        }]}
        onSuccess={(paymentId) => {
          console.log('Payment successful:', paymentId);
          // Redirect to success page or update UI
        }}
        onError={(error) => {
          console.error('Payment failed:', error);
          // Show error message to user
        }}
      >
        Subscribe Now
      </PaymentButton>
    </div>
  );
}
```

### Using the Payment Hook

For more control over the payment flow:

```tsx
import { usePayment } from '@/hooks/usePayment';

function CustomPaymentFlow() {
  const { openCheckout, isLoading, error, isOpen } = usePayment();

  const handlePayment = async () => {
    try {
      await openCheckout({
        products: [{
          productId: 'premium_plan_monthly',
          quantity: 1
        }],
        customerEmail: 'user@example.com',
        redirectUrl: '/payment-success'
      });
    } catch (err) {
      console.error('Failed to open checkout:', err);
    }
  };

  return (
    <div>
      <button 
        onClick={handlePayment} 
        disabled={isLoading || isOpen}
        className="bg-blue-500 text-white px-4 py-2 rounded disabled:opacity-50"
      >
        {isLoading ? 'Loading...' : 'Pay Now'}
      </button>
      
      {error && (
        <div className="text-red-500 mt-2">
          Error: {error}
        </div>
      )}
    </div>
  );
}
```

## Payment Components

### PaymentButton Component

A ready-to-use payment button with built-in loading states and error handling:

```tsx
import { PaymentButton } from '@/components/payments/PaymentButton';

// Basic usage
<PaymentButton
  products={[{ productId: 'product_123', quantity: 1 }]}
  onSuccess={(paymentId) => console.log('Success:', paymentId)}
  onError={(error) => console.error('Error:', error)}
>
  Buy Now
</PaymentButton>

// With custom styling
<PaymentButton
  products={[{ productId: 'product_123', quantity: 1 }]}
  variant="outline"
  size="lg"
  className="w-full"
  disabled={!userCanPurchase}
  loading={isProcessing}
>
  Purchase Premium
</PaymentButton>

// Multiple products
<PaymentButton
  products={[
    { productId: 'product_1', quantity: 2 },
    { productId: 'product_2', quantity: 1 }
  ]}
  onSuccess={(paymentId) => {
    // Handle successful payment
    router.push(`/success?payment=${paymentId}`);
  }}
>
  Buy Bundle
</PaymentButton>
```

### PaymentStatus Component

Display payment status with appropriate UI feedback:

```tsx
import { PaymentStatus } from '@/components/payments/PaymentStatus';

function PaymentStatusPage() {
  const [paymentStatus, setPaymentStatus] = useState('processing');
  const [paymentId, setPaymentId] = useState('pay_123');

  return (
    <div className="max-w-md mx-auto p-6">
      <PaymentStatus
        paymentId={paymentId}
        status={paymentStatus}
        amount={999} // $9.99 in cents
        currency="USD"
        onRetry={() => {
          // Handle retry logic
          setPaymentStatus('processing');
        }}
      />
    </div>
  );
}
```

## Subscription Management

### SubscriptionButton Component

Handle subscription payments with built-in plan display:

```tsx
import { SubscriptionButton } from '@/components/payments/SubscriptionButton';

function PricingPage() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Basic Plan */}
      <div className="border rounded-lg p-6">
        <h3 className="text-xl font-bold">Basic</h3>
        <p className="text-3xl font-bold">$5<span className="text-sm">/month</span></p>
        
        <SubscriptionButton
          subscriptionProductId="basic_monthly"
          planName="Basic Plan"
          price={5}
          interval="monthly"
          features={['10 projects', 'Basic support', '1GB storage']}
          onSubscriptionCreated={(subscriptionId) => {
            console.log('Subscription created:', subscriptionId);
            // Update user's subscription status
          }}
          onError={(error) => {
            console.error('Subscription failed:', error);
          }}
        >
          Choose Basic
        </SubscriptionButton>
      </div>

      {/* Premium Plan */}
      <div className="border rounded-lg p-6 border-blue-500">
        <h3 className="text-xl font-bold">Premium</h3>
        <p className="text-3xl font-bold">$15<span className="text-sm">/month</span></p>
        
        <SubscriptionButton
          subscriptionProductId="premium_monthly"
          planName="Premium Plan"
          price={15}
          interval="monthly"
          features={['Unlimited projects', 'Priority support', '10GB storage']}
          className="bg-blue-500 hover:bg-blue-600"
        >
          Choose Premium
        </SubscriptionButton>
      </div>
    </div>
  );
}
```

### useSubscription Hook

Manage subscriptions programmatically:

```tsx
import { useSubscription } from '@/hooks/useSubscription';

function SubscriptionManager() {
  const { 
    createSubscription, 
    cancelSubscription, 
    subscriptions, 
    isLoading, 
    error 
  } = useSubscription();

  const handleCreateSubscription = async (productId: string) => {
    try {
      await createSubscription(productId);
      // Subscription created successfully
    } catch (err) {
      console.error('Failed to create subscription:', err);
    }
  };

  const handleCancelSubscription = async (subscriptionId: string) => {
    try {
      await cancelSubscription(subscriptionId);
      // Subscription canceled successfully
    } catch (err) {
      console.error('Failed to cancel subscription:', err);
    }
  };

  return (
    <div>
      <h2>Your Subscriptions</h2>
      
      {subscriptions.map(subscription => (
        <div key={subscription.id} className="border p-4 rounded mb-4">
          <h3>{subscription.productId}</h3>
          <p>Status: {subscription.status}</p>
          <p>Next billing: {subscription.currentPeriodEnd.toLocaleDateString()}</p>
          
          {subscription.status === 'active' && (
            <button
              onClick={() => handleCancelSubscription(subscription.id)}
              disabled={isLoading}
              className="bg-red-500 text-white px-4 py-2 rounded"
            >
              Cancel Subscription
            </button>
          )}
        </div>
      ))}
      
      {error && (
        <div className="text-red-500 p-4 border border-red-200 rounded">
          {error}
        </div>
      )}
    </div>
  );
}
```

## Hooks Usage

### usePayment Hook

Complete payment management with the usePayment hook:

```tsx
import { usePayment } from '@/hooks/usePayment';

function PaymentFlow() {
  const { 
    openCheckout, 
    closeCheckout, 
    isOpen, 
    isLoading, 
    error, 
    lastPaymentEvent 
  } = usePayment();

  // Handle payment events
  useEffect(() => {
    if (lastPaymentEvent) {
      switch (lastPaymentEvent.event_type) {
        case 'checkout.opened':
          console.log('Checkout opened');
          break;
        case 'checkout.closed':
          console.log('Checkout closed');
          break;
        case 'checkout.redirect':
          console.log('Redirecting to success page');
          break;
        case 'checkout.error':
          console.error('Checkout error:', lastPaymentEvent.data?.error);
          break;
      }
    }
  }, [lastPaymentEvent]);

  const handleOpenCheckout = async () => {
    await openCheckout({
      products: [{ productId: 'premium_plan', quantity: 1 }],
      customerEmail: 'user@example.com',
      redirectUrl: '/payment-success',
      queryParams: {
        utm_source: 'website',
        utm_campaign: 'premium_upgrade'
      }
    });
  };

  return (
    <div>
      <button onClick={handleOpenCheckout} disabled={isLoading}>
        {isLoading ? 'Opening checkout...' : 'Pay Now'}
      </button>
      
      {isOpen && (
        <button onClick={closeCheckout}>
          Close Checkout
        </button>
      )}
      
      {error && <div className="error">{error}</div>}
    </div>
  );
}
```

### Custom Hook for Product-Specific Payments

Create custom hooks for specific use cases:

```tsx
import { usePayment } from '@/hooks/usePayment';
import { useCallback } from 'react';

function useUpgradePayment() {
  const { openCheckout, isLoading, error } = usePayment();

  const upgradeToPlus = useCallback(async () => {
    return openCheckout({
      products: [{ productId: 'plus_monthly', quantity: 1 }],
      redirectUrl: '/upgrade-success'
    });
  }, [openCheckout]);

  const upgradeToPro = useCallback(async () => {
    return openCheckout({
      products: [{ productId: 'pro_monthly', quantity: 1 }],
      redirectUrl: '/upgrade-success'
    });
  }, [openCheckout]);

  return {
    upgradeToPlus,
    upgradeToPro,
    isLoading,
    error
  };
}

// Usage
function UpgradeButton() {
  const { upgradeToPlus, isLoading, error } = useUpgradePayment();

  return (
    <button onClick={upgradeToPlus} disabled={isLoading}>
      {isLoading ? 'Processing...' : 'Upgrade to Plus'}
    </button>
  );
}
```

## Error Handling

### Comprehensive Error Handling

Handle different types of payment errors:

```tsx
import { PaymentError, PaymentErrorType } from '@/lib/payments/types';

function PaymentWithErrorHandling() {
  const { openCheckout } = usePayment();
  const [errorMessage, setErrorMessage] = useState<string>('');

  const handlePayment = async () => {
    try {
      await openCheckout({
        products: [{ productId: 'premium_plan', quantity: 1 }]
      });
    } catch (error) {
      handlePaymentError(error as PaymentError);
    }
  };

  const handlePaymentError = (error: PaymentError) => {
    switch (error.type) {
      case PaymentErrorType.CONFIGURATION_ERROR:
        setErrorMessage('Payment system is not properly configured. Please try again later.');
        break;
      case PaymentErrorType.NETWORK_ERROR:
        setErrorMessage('Network error. Please check your connection and try again.');
        break;
      case PaymentErrorType.VALIDATION_ERROR:
        setErrorMessage('Invalid payment information. Please check your details.');
        break;
      case PaymentErrorType.PAYMENT_DECLINED:
        setErrorMessage('Payment was declined. Please try a different payment method.');
        break;
      default:
        setErrorMessage('An unexpected error occurred. Please try again.');
    }
  };

  return (
    <div>
      <button onClick={handlePayment}>Pay Now</button>
      {errorMessage && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mt-4">
          {errorMessage}
        </div>
      )}
    </div>
  );
}
```

### Error Boundary for Payment Components

Create an error boundary specifically for payment components:

```tsx
import React, { Component, ReactNode } from 'react';

interface PaymentErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class PaymentErrorBoundary extends Component<
  { children: ReactNode },
  PaymentErrorBoundaryState
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): PaymentErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Payment component error:', error, errorInfo);
    // Log to error reporting service
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-red-50 border border-red-200 rounded p-4">
          <h3 className="text-red-800 font-semibold">Payment Error</h3>
          <p className="text-red-600">
            Something went wrong with the payment system. Please refresh the page and try again.
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="mt-2 bg-red-600 text-white px-4 py-2 rounded"
          >
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// Usage
function App() {
  return (
    <PaymentErrorBoundary>
      <PaymentButton products={[{ productId: 'premium', quantity: 1 }]}>
        Subscribe
      </PaymentButton>
    </PaymentErrorBoundary>
  );
}
```

## Advanced Usage

### Custom Payment Flow with Multiple Steps

Create a multi-step payment process:

```tsx
import { useState } from 'react';
import { usePayment } from '@/hooks/usePayment';

function MultiStepPayment() {
  const [step, setStep] = useState(1);
  const [selectedPlan, setSelectedPlan] = useState<string>('');
  const [customerInfo, setCustomerInfo] = useState({
    email: '',
    name: ''
  });
  
  const { openCheckout, isLoading } = usePayment();

  const handlePlanSelection = (planId: string) => {
    setSelectedPlan(planId);
    setStep(2);
  };

  const handleCustomerInfo = (info: typeof customerInfo) => {
    setCustomerInfo(info);
    setStep(3);
  };

  const handlePayment = async () => {
    await openCheckout({
      products: [{ productId: selectedPlan, quantity: 1 }],
      customerEmail: customerInfo.email,
      redirectUrl: '/payment-success'
    });
  };

  return (
    <div className="max-w-md mx-auto">
      {step === 1 && (
        <PlanSelection onSelect={handlePlanSelection} />
      )}
      
      {step === 2 && (
        <CustomerInfoForm 
          onSubmit={handleCustomerInfo}
          onBack={() => setStep(1)}
        />
      )}
      
      {step === 3 && (
        <PaymentSummary
          plan={selectedPlan}
          customer={customerInfo}
          onConfirm={handlePayment}
          onBack={() => setStep(2)}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}
```

### Payment with Coupon Codes

Implement coupon code functionality:

```tsx
import { useState } from 'react';
import { usePayment } from '@/hooks/usePayment';

function PaymentWithCoupon() {
  const [couponCode, setCouponCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const { openCheckout } = usePayment();

  const applyCoupon = async () => {
    // Validate coupon code with your backend
    try {
      const response = await fetch('/api/validate-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode })
      });
      
      const result = await response.json();
      if (result.valid) {
        setDiscount(result.discount);
      }
    } catch (error) {
      console.error('Coupon validation failed:', error);
    }
  };

  const handlePayment = async () => {
    await openCheckout({
      products: [{ productId: 'premium_plan', quantity: 1 }],
      queryParams: {
        coupon: couponCode,
        discount: discount.toString()
      }
    });
  };

  return (
    <div>
      <div className="mb-4">
        <input
          type="text"
          placeholder="Coupon code"
          value={couponCode}
          onChange={(e) => setCouponCode(e.target.value)}
          className="border rounded px-3 py-2 mr-2"
        />
        <button onClick={applyCoupon} className="bg-gray-500 text-white px-4 py-2 rounded">
          Apply
        </button>
      </div>
      
      {discount > 0 && (
        <div className="text-green-600 mb-4">
          Discount applied: {discount}% off
        </div>
      )}
      
      <button onClick={handlePayment} className="bg-blue-500 text-white px-6 py-3 rounded">
        Pay Now
      </button>
    </div>
  );
}
```

## Testing

### Testing Payment Components

Test payment components with mocked hooks:

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { PaymentButton } from '@/components/payments/PaymentButton';

// Mock the usePayment hook
vi.mock('@/hooks/usePayment', () => ({
  usePayment: () => ({
    openCheckout: vi.fn(),
    isLoading: false,
    error: null,
    isOpen: false
  })
}));

describe('PaymentButton', () => {
  it('renders payment button correctly', () => {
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

  it('calls openCheckout when clicked', () => {
    const mockOpenCheckout = vi.fn();
    vi.mocked(usePayment).mockReturnValue({
      openCheckout: mockOpenCheckout,
      isLoading: false,
      error: null,
      isOpen: false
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

    fireEvent.click(screen.getByText('Buy Now'));
    expect(mockOpenCheckout).toHaveBeenCalledWith({
      products: [{ productId: 'test_product', quantity: 1 }]
    });
  });
});
```

### Integration Testing

Test complete payment flows:

```tsx
import { renderHook, act } from '@testing-library/react';
import { usePayment } from '@/hooks/usePayment';

describe('usePayment Integration', () => {
  it('handles complete payment flow', async () => {
    const { result } = renderHook(() => usePayment());

    // Test opening checkout
    await act(async () => {
      await result.current.openCheckout({
        products: [{ productId: 'test_product', quantity: 1 }]
      });
    });

    expect(result.current.isOpen).toBe(true);

    // Test closing checkout
    act(() => {
      result.current.closeCheckout();
    });

    expect(result.current.isOpen).toBe(false);
  });
});
```

### Testing with Test Cards

Use Dodo Payments test card numbers:

```tsx
// Test card numbers for different scenarios
const TEST_CARDS = {
  SUCCESS: '4242424242424242',
  DECLINE: '4000000000000002',
  INSUFFICIENT_FUNDS: '4000000000009995',
  EXPIRED: '4000000000000069'
};

function TestPaymentFlow() {
  const { openCheckout } = usePayment();

  const testPayment = async (cardType: keyof typeof TEST_CARDS) => {
    await openCheckout({
      products: [{ productId: 'test_product', quantity: 1 }],
      queryParams: {
        test_card: TEST_CARDS[cardType]
      }
    });
  };

  return (
    <div>
      <button onClick={() => testPayment('SUCCESS')}>Test Success</button>
      <button onClick={() => testPayment('DECLINE')}>Test Decline</button>
      <button onClick={() => testPayment('INSUFFICIENT_FUNDS')}>Test Insufficient Funds</button>
    </div>
  );
}
```

## Best Practices

### 1. Error Handling

Always handle errors gracefully:

```tsx
// ✅ Good: Comprehensive error handling
const handlePayment = async () => {
  try {
    await openCheckout({ products: [...] });
  } catch (error) {
    if (error.type === PaymentErrorType.NETWORK_ERROR) {
      // Show retry option
    } else {
      // Show generic error message
    }
  }
};

// ❌ Bad: No error handling
const handlePayment = async () => {
  await openCheckout({ products: [...] });
};
```

### 2. Loading States

Always show loading states during payment operations:

```tsx
// ✅ Good: Clear loading states
<button disabled={isLoading}>
  {isLoading ? 'Processing...' : 'Pay Now'}
</button>

// ❌ Bad: No loading indication
<button onClick={handlePayment}>Pay Now</button>
```

### 3. User Feedback

Provide clear feedback for all payment states:

```tsx
// ✅ Good: Clear user feedback
{error && (
  <div className="error-message">
    {error}
    <button onClick={retryPayment}>Try Again</button>
  </div>
)}

{isLoading && (
  <div className="loading-message">
    Processing your payment...
  </div>
)}
```

### 4. Security

Never expose sensitive information:

```tsx
// ✅ Good: Only expose necessary data
const paymentData = {
  productId: 'premium_plan',
  quantity: 1
};

// ❌ Bad: Exposing sensitive data
const paymentData = {
  productId: 'premium_plan',
  apiKey: 'live_pk_...' // Never do this!
};
```

### 5. Accessibility

Make payment components accessible:

```tsx
// ✅ Good: Accessible payment button
<button
  onClick={handlePayment}
  disabled={isLoading}
  aria-label="Purchase premium plan for $9.99 per month"
  aria-describedby="payment-description"
>
  {isLoading ? 'Processing...' : 'Subscribe Now'}
</button>

<div id="payment-description" className="sr-only">
  This will open a secure payment form to complete your subscription
</div>
```

### 6. Performance

Optimize payment component performance:

```tsx
// ✅ Good: Memoized payment component
const PaymentButton = memo(({ products, onSuccess, onError, children }) => {
  const { openCheckout, isLoading } = usePayment();
  
  const handleClick = useCallback(async () => {
    try {
      await openCheckout({ products });
      onSuccess?.();
    } catch (error) {
      onError?.(error);
    }
  }, [products, openCheckout, onSuccess, onError]);

  return (
    <button onClick={handleClick} disabled={isLoading}>
      {children}
    </button>
  );
});
```

## Troubleshooting Common Issues

### Issue: Payment overlay not opening
**Solution**: Check browser console for errors, verify API keys, ensure products exist

### Issue: Webhook events not received
**Solution**: Verify webhook URL is accessible, check Supabase Edge Function logs

### Issue: Payment succeeds but user not redirected
**Solution**: Check redirect URL configuration, verify success page exists

### Issue: Subscription not created after payment
**Solution**: Check webhook processing, verify subscription product configuration

For more detailed troubleshooting, see the [Configuration Guide](./CONFIGURATION.md).

## Next Steps

- Review the [Configuration Guide](./CONFIGURATION.md) for environment setup
- Check the [Setup Guide](./SETUP_GUIDE.md) for initial configuration
- Explore the [API Reference](./API_REFERENCE.md) for detailed method documentation
- Join the community for support and best practices sharing
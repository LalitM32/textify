# Dodo Payments Integration Guide

This guide provides step-by-step instructions for integrating Dodo Payments into your existing React application, including migration strategies and advanced integration patterns.

## Table of Contents

- [Integration Overview](#integration-overview)
- [Migration from Other Payment Systems](#migration-from-other-payment-systems)
- [Custom Integration Patterns](#custom-integration-patterns)
- [Backend Integration](#backend-integration)
- [State Management Integration](#state-management-integration)
- [UI Framework Integration](#ui-framework-integration)
- [Advanced Patterns](#advanced-patterns)

## Integration Overview

### Architecture Integration

The Dodo Payments integration follows a modular architecture that can be easily integrated into existing React applications:

```
Your App
├── Components (existing)
├── Hooks (existing)
├── Services (existing)
└── Payments (new)
    ├── Components
    ├── Hooks
    ├── Services
    └── Types
```

### Integration Points

1. **Component Level**: Drop-in payment components
2. **Hook Level**: Payment logic hooks
3. **Service Level**: Payment service integration
4. **State Level**: Payment state management

## Migration from Other Payment Systems

### From Stripe

If you're migrating from Stripe, here's how to adapt your existing code:

```tsx
// Before (Stripe)
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';

const stripePromise = loadStripe('pk_test_...');

function StripePayment() {
  const stripe = useStripe();
  const elements = useElements();

  const handleSubmit = async (event) => {
    event.preventDefault();
    const { error, paymentMethod } = await stripe.createPaymentMethod({
      type: 'card',
      card: elements.getElement(CardElement),
    });
    // Handle payment...
  };

  return (
    <Elements stripe={stripePromise}>
      <form onSubmit={handleSubmit}>
        <CardElement />
        <button type="submit">Pay</button>
      </form>
    </Elements>
  );
}
```

```tsx
// After (Dodo Payments)
import { usePayment } from '@/hooks/usePayment';

function DodoPayment() {
  const { openCheckout, isLoading, error } = usePayment();

  const handleSubmit = async (event) => {
    event.preventDefault();
    await openCheckout({
      products: [{ productId: 'your_product_id', quantity: 1 }]
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <button type="submit" disabled={isLoading}>
        {isLoading ? 'Processing...' : 'Pay'}
      </button>
      {error && <div className="error">{error}</div>}
    </form>
  );
}
```

### Migration Checklist

- [ ] Replace Stripe SDK with Dodo Payments SDK
- [ ] Update API keys in environment variables
- [ ] Replace payment components with Dodo equivalents
- [ ] Update webhook endpoints
- [ ] Test payment flows thoroughly
- [ ] Update error handling logic

## Custom Integration Patterns

### Wrapper Component Pattern

Create a wrapper component to integrate with your existing design system:

```tsx
import { PaymentButton as DodoPaymentButton } from '@/components/payments/PaymentButton';
import { Button } from '@/components/ui/Button'; // Your existing button

interface CustomPaymentButtonProps {
  productId: string;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  onSuccess?: (paymentId: string) => void;
  onError?: (error: string) => void;
}

export function CustomPaymentButton({
  productId,
  children,
  variant = 'primary',
  size = 'md',
  onSuccess,
  onError,
  ...props
}: CustomPaymentButtonProps) {
  return (
    <DodoPaymentButton
      products={[{ productId, quantity: 1 }]}
      onSuccess={onSuccess}
      onError={onError}
      className={`custom-payment-button ${variant} ${size}`}
      {...props}
    >
      {children}
    </DodoPaymentButton>
  );
}

// Usage
<CustomPaymentButton
  productId="premium_plan"
  variant="primary"
  size="lg"
  onSuccess={(paymentId) => {
    // Your custom success logic
    analytics.track('payment_success', { paymentId });
    router.push('/success');
  }}
>
  Upgrade Now
</CustomPaymentButton>
```

### Higher-Order Component Pattern

Create an HOC for payment functionality:

```tsx
import { ComponentType } from 'react';
import { usePayment } from '@/hooks/usePayment';

interface WithPaymentProps {
  onPayment: (productId: string) => Promise<void>;
  isPaymentLoading: boolean;
  paymentError: string | null;
}

export function withPayment<P extends object>(
  Component: ComponentType<P & WithPaymentProps>
) {
  return function PaymentEnhancedComponent(props: P) {
    const { openCheckout, isLoading, error } = usePayment();

    const handlePayment = async (productId: string) => {
      await openCheckout({
        products: [{ productId, quantity: 1 }]
      });
    };

    return (
      <Component
        {...props}
        onPayment={handlePayment}
        isPaymentLoading={isLoading}
        paymentError={error}
      />
    );
  };
}

// Usage
const EnhancedPricingCard = withPayment(PricingCard);

function PricingCard({ 
  plan, 
  onPayment, 
  isPaymentLoading, 
  paymentError 
}: PricingCardProps & WithPaymentProps) {
  return (
    <div className="pricing-card">
      <h3>{plan.name}</h3>
      <p>${plan.price}/month</p>
      <button 
        onClick={() => onPayment(plan.productId)}
        disabled={isPaymentLoading}
      >
        {isPaymentLoading ? 'Processing...' : 'Subscribe'}
      </button>
      {paymentError && <div className="error">{paymentError}</div>}
    </div>
  );
}
```

## Backend Integration

### Express.js Integration

Integrate with your Express.js backend:

```javascript
// server/routes/payments.js
const express = require('express');
const { DodoPayments } = require('dodopayments-node');

const router = express.Router();
const dodo = new DodoPayments(process.env.DODO_PAYMENTS_SECRET_KEY);

// Create payment intent
router.post('/create-payment-intent', async (req, res) => {
  try {
    const { productId, customerId } = req.body;
    
    const paymentIntent = await dodo.paymentIntents.create({
      product_id: productId,
      customer_id: customerId,
      currency: 'usd'
    });

    res.json({ 
      client_secret: paymentIntent.client_secret 
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Handle webhooks
router.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['dodo-signature'];
  
  try {
    const event = dodo.webhooks.constructEvent(
      req.body,
      sig,
      process.env.DODO_WEBHOOK_SECRET
    );

    switch (event.type) {
      case 'payment.succeeded':
        // Handle successful payment
        handlePaymentSuccess(event.data);
        break;
      case 'payment.failed':
        // Handle failed payment
        handlePaymentFailure(event.data);
        break;
    }

    res.json({ received: true });
  } catch (err) {
    res.status(400).send(`Webhook Error: ${err.message}`);
  }
});

module.exports = router;
```

### Next.js API Routes Integration

```typescript
// pages/api/payments/create-intent.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { DodoPayments } from 'dodopayments-node';

const dodo = new DodoPayments(process.env.DODO_PAYMENTS_SECRET_KEY!);

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { productId, customerId } = req.body;

    const paymentIntent = await dodo.paymentIntents.create({
      product_id: productId,
      customer_id: customerId,
      currency: 'usd'
    });

    res.json({ client_secret: paymentIntent.client_secret });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}
```

## State Management Integration

### Redux Integration

Integrate with Redux for global payment state:

```typescript
// store/paymentSlice.ts
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

interface PaymentState {
  isLoading: boolean;
  error: string | null;
  currentPayment: any | null;
  paymentHistory: any[];
}

const initialState: PaymentState = {
  isLoading: false,
  error: null,
  currentPayment: null,
  paymentHistory: []
};

export const createPayment = createAsyncThunk(
  'payment/create',
  async (paymentData: any) => {
    // Your payment creation logic
    const response = await fetch('/api/payments/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(paymentData)
    });
    return response.json();
  }
);

const paymentSlice = createSlice({
  name: 'payment',
  initialState,
  reducers: {
    clearPaymentError: (state) => {
      state.error = null;
    },
    setCurrentPayment: (state, action) => {
      state.currentPayment = action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(createPayment.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createPayment.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentPayment = action.payload;
        state.paymentHistory.push(action.payload);
      })
      .addCase(createPayment.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message || 'Payment failed';
      });
  }
});

export const { clearPaymentError, setCurrentPayment } = paymentSlice.actions;
export default paymentSlice.reducer;
```

### Zustand Integration

Integrate with Zustand for simpler state management:

```typescript
// store/paymentStore.ts
import { create } from 'zustand';
import { PaymentService } from '@/lib/payments/PaymentService';

interface PaymentStore {
  isLoading: boolean;
  error: string | null;
  payments: any[];
  
  // Actions
  createPayment: (productId: string) => Promise<void>;
  clearError: () => void;
  addPayment: (payment: any) => void;
}

export const usePaymentStore = create<PaymentStore>((set, get) => ({
  isLoading: false,
  error: null,
  payments: [],

  createPayment: async (productId: string) => {
    set({ isLoading: true, error: null });
    
    try {
      const paymentService = new PaymentService();
      await paymentService.openCheckout({
        products: [{ productId, quantity: 1 }]
      });
    } catch (error) {
      set({ error: error.message });
    } finally {
      set({ isLoading: false });
    }
  },

  clearError: () => set({ error: null }),
  
  addPayment: (payment: any) => 
    set((state) => ({ 
      payments: [...state.payments, payment] 
    }))
}));

// Usage in component
function PaymentComponent() {
  const { createPayment, isLoading, error } = usePaymentStore();

  return (
    <button 
      onClick={() => createPayment('premium_plan')}
      disabled={isLoading}
    >
      {isLoading ? 'Processing...' : 'Pay Now'}
    </button>
  );
}
```

## UI Framework Integration

### Material-UI Integration

```tsx
import { Button, CircularProgress, Alert } from '@mui/material';
import { usePayment } from '@/hooks/usePayment';

function MaterialUIPaymentButton({ productId, children, ...props }) {
  const { openCheckout, isLoading, error } = usePayment();

  const handlePayment = async () => {
    await openCheckout({
      products: [{ productId, quantity: 1 }]
    });
  };

  return (
    <>
      <Button
        variant="contained"
        color="primary"
        onClick={handlePayment}
        disabled={isLoading}
        startIcon={isLoading ? <CircularProgress size={20} /> : null}
        {...props}
      >
        {isLoading ? 'Processing...' : children}
      </Button>
      
      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
    </>
  );
}
```

### Chakra UI Integration

```tsx
import { Button, Alert, AlertIcon, Spinner } from '@chakra-ui/react';
import { usePayment } from '@/hooks/usePayment';

function ChakraPaymentButton({ productId, children, ...props }) {
  const { openCheckout, isLoading, error } = usePayment();

  const handlePayment = async () => {
    await openCheckout({
      products: [{ productId, quantity: 1 }]
    });
  };

  return (
    <>
      <Button
        colorScheme="blue"
        onClick={handlePayment}
        isLoading={isLoading}
        loadingText="Processing..."
        spinner={<Spinner size="sm" />}
        {...props}
      >
        {children}
      </Button>
      
      {error && (
        <Alert status="error" mt={4}>
          <AlertIcon />
          {error}
        </Alert>
      )}
    </>
  );
}
```

## Advanced Patterns

### Payment Context Provider

Create a payment context for complex applications:

```tsx
import { createContext, useContext, useReducer, ReactNode } from 'react';

interface PaymentState {
  isLoading: boolean;
  error: string | null;
  currentPayment: any | null;
  paymentHistory: any[];
}

interface PaymentContextType extends PaymentState {
  createPayment: (productId: string) => Promise<void>;
  clearError: () => void;
  addToHistory: (payment: any) => void;
}

const PaymentContext = createContext<PaymentContextType | undefined>(undefined);

function paymentReducer(state: PaymentState, action: any): PaymentState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false };
    case 'SET_CURRENT_PAYMENT':
      return { ...state, currentPayment: action.payload, isLoading: false };
    case 'ADD_TO_HISTORY':
      return { 
        ...state, 
        paymentHistory: [...state.paymentHistory, action.payload] 
      };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    default:
      return state;
  }
}

export function PaymentProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(paymentReducer, {
    isLoading: false,
    error: null,
    currentPayment: null,
    paymentHistory: []
  });

  const createPayment = async (productId: string) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    
    try {
      // Payment logic here
      const payment = await processPayment(productId);
      dispatch({ type: 'SET_CURRENT_PAYMENT', payload: payment });
      dispatch({ type: 'ADD_TO_HISTORY', payload: payment });
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: error.message });
    }
  };

  const clearError = () => {
    dispatch({ type: 'CLEAR_ERROR' });
  };

  const addToHistory = (payment: any) => {
    dispatch({ type: 'ADD_TO_HISTORY', payload: payment });
  };

  return (
    <PaymentContext.Provider
      value={{
        ...state,
        createPayment,
        clearError,
        addToHistory
      }}
    >
      {children}
    </PaymentContext.Provider>
  );
}

export function usePaymentContext() {
  const context = useContext(PaymentContext);
  if (!context) {
    throw new Error('usePaymentContext must be used within PaymentProvider');
  }
  return context;
}
```

### Micro-frontend Integration

For micro-frontend architectures:

```tsx
// payment-microfrontend/src/PaymentModule.tsx
import { PaymentProvider } from './PaymentProvider';
import { PaymentButton } from './components/PaymentButton';

export function PaymentModule({ 
  config, 
  onPaymentSuccess, 
  onPaymentError 
}: PaymentModuleProps) {
  return (
    <PaymentProvider config={config}>
      <PaymentButton
        onSuccess={onPaymentSuccess}
        onError={onPaymentError}
      />
    </PaymentProvider>
  );
}

// main-app/src/App.tsx
import { lazy, Suspense } from 'react';

const PaymentModule = lazy(() => import('payment-microfrontend/PaymentModule'));

function App() {
  return (
    <div>
      <Suspense fallback={<div>Loading payment module...</div>}>
        <PaymentModule
          config={{
            apiKey: process.env.REACT_APP_DODO_API_KEY,
            mode: 'test'
          }}
          onPaymentSuccess={(paymentId) => {
            // Handle success in main app
          }}
          onPaymentError={(error) => {
            // Handle error in main app
          }}
        />
      </Suspense>
    </div>
  );
}
```

### Plugin Architecture

Create a plugin system for payments:

```typescript
// PaymentPlugin.ts
interface PaymentPlugin {
  name: string;
  version: string;
  initialize: (config: any) => Promise<void>;
  createPayment: (options: any) => Promise<any>;
  handleWebhook: (event: any) => Promise<void>;
}

class PaymentPluginManager {
  private plugins: Map<string, PaymentPlugin> = new Map();

  registerPlugin(plugin: PaymentPlugin) {
    this.plugins.set(plugin.name, plugin);
  }

  async initializePlugin(name: string, config: any) {
    const plugin = this.plugins.get(name);
    if (plugin) {
      await plugin.initialize(config);
    }
  }

  async createPayment(pluginName: string, options: any) {
    const plugin = this.plugins.get(pluginName);
    if (plugin) {
      return await plugin.createPayment(options);
    }
    throw new Error(`Plugin ${pluginName} not found`);
  }
}

// DodoPaymentsPlugin.ts
export const dodoPaymentsPlugin: PaymentPlugin = {
  name: 'dodo-payments',
  version: '1.0.0',
  
  async initialize(config) {
    // Initialize Dodo Payments
  },
  
  async createPayment(options) {
    // Create payment using Dodo Payments
  },
  
  async handleWebhook(event) {
    // Handle Dodo Payments webhook
  }
};

// Usage
const pluginManager = new PaymentPluginManager();
pluginManager.registerPlugin(dodoPaymentsPlugin);
await pluginManager.initializePlugin('dodo-payments', config);
```

## Testing Integration

### Integration Test Setup

```typescript
// tests/integration/payment.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PaymentProvider } from '@/contexts/PaymentContext';
import { PaymentButton } from '@/components/payments/PaymentButton';

const TestWrapper = ({ children }) => (
  <PaymentProvider config={{ mode: 'test' }}>
    {children}
  </PaymentProvider>
);

describe('Payment Integration', () => {
  it('completes payment flow successfully', async () => {
    render(
      <PaymentButton productId="test_product">
        Buy Now
      </PaymentButton>,
      { wrapper: TestWrapper }
    );

    fireEvent.click(screen.getByText('Buy Now'));

    await waitFor(() => {
      expect(screen.getByText('Processing...')).toBeInTheDocument();
    });

    // Mock successful payment
    await waitFor(() => {
      expect(screen.getByText('Payment Successful')).toBeInTheDocument();
    });
  });
});
```

## Performance Optimization

### Code Splitting

```tsx
import { lazy, Suspense } from 'react';

// Lazy load payment components
const PaymentButton = lazy(() => import('@/components/payments/PaymentButton'));
const SubscriptionManager = lazy(() => import('@/components/payments/SubscriptionManager'));

function App() {
  return (
    <div>
      <Suspense fallback={<div>Loading...</div>}>
        <PaymentButton productId="premium_plan">
          Upgrade
        </PaymentButton>
      </Suspense>
    </div>
  );
}
```

### Bundle Optimization

```javascript
// webpack.config.js
module.exports = {
  optimization: {
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        payments: {
          test: /[\\/]payments[\\/]/,
          name: 'payments',
          chunks: 'all',
        },
      },
    },
  },
};
```

This integration guide provides comprehensive patterns for integrating Dodo Payments into various React application architectures. Choose the patterns that best fit your application's needs and existing architecture.
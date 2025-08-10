# Design Document

## Overview

The Dodo Payments integration will be implemented as a modular payment system within our React application, leveraging the existing architecture patterns and UI components. The design follows a service-oriented approach with clear separation of concerns between payment logic, UI components, and state management. The integration will support both one-time payments and subscriptions through the Dodo Payments Checkout SDK with overlay functionality.

The system will be built using TypeScript for type safety, React Hook Form for form management, and TanStack Query for server state management, aligning with our existing technology stack. The implementation will include comprehensive error handling, environment configuration management, and webhook processing capabilities.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    A[React Application] --> B[Payment Service Layer]
    B --> C[Dodo Payments SDK]
    B --> D[Configuration Manager]
    B --> E[Event Handler]
    
    F[UI Components] --> B
    G[Webhook Handler] --> H[Supabase Edge Functions]
    H --> I[Database]
    
    C --> J[Dodo Payments API]
    
    subgraph "Frontend Layer"
        A
        F
    end
    
    subgraph "Service Layer"
        B
        D
        E
    end
    
    subgraph "External Services"
        C
        J
    end
    
    subgraph "Backend Layer"
        G
        H
        I
    end
```

### Component Architecture

The payment system will be organized into the following architectural layers:

1. **Presentation Layer**: React components for checkout UI, payment buttons, and status displays
2. **Service Layer**: Payment service classes for SDK management, configuration, and business logic
3. **Integration Layer**: Dodo Payments SDK wrapper and event handling
4. **Persistence Layer**: Webhook handlers and database integration through Supabase

### Data Flow

1. User initiates payment through UI component
2. Payment service validates configuration and initializes SDK
3. Checkout overlay opens with product information
4. User completes payment through Dodo Payments interface
5. Payment events are handled and UI state is updated
6. Webhooks are processed for payment confirmation and subscription management
7. Application state is synchronized with payment status

## Components and Interfaces

### Core Interfaces

```typescript
// Payment Configuration Interface
interface PaymentConfig {
  mode: 'test' | 'live';
  theme: 'light' | 'dark';
  linkType: 'static' | 'dynamic';
  apiKey: string;
  webhookSecret: string;
}

// Product Interface
interface PaymentProduct {
  productId: string;
  quantity: number;
  name?: string;
  price?: number;
  description?: string;
}

// Checkout Options Interface
interface CheckoutOptions {
  products?: PaymentProduct[];
  paymentLink?: string;
  redirectUrl?: string;
  queryParams?: Record<string, string>;
  customerEmail?: string;
}

// Payment Event Interface
interface PaymentEvent {
  event_type: 'checkout.opened' | 'checkout.closed' | 'checkout.redirect' | 'checkout.error';
  data?: {
    message?: string;
    error?: string;
    paymentId?: string;
  };
}

// Webhook Payload Interface
interface WebhookPayload {
  type: 'payment.succeeded' | 'payment.failed' | 'subscription.created' | 'subscription.updated';
  data: {
    id: string;
    status: string;
    amount?: number;
    currency?: string;
    customerId?: string;
    subscriptionId?: string;
  };
}
```

### Service Components

#### PaymentService Class

```typescript
class PaymentService {
  private config: PaymentConfig;
  private isInitialized: boolean = false;

  constructor(config: PaymentConfig);
  
  public initialize(): Promise<void>;
  public openCheckout(options: CheckoutOptions): Promise<void>;
  public closeCheckout(): void;
  public isCheckoutOpen(): boolean;
  public updateConfig(config: Partial<PaymentConfig>): void;
  
  private handlePaymentEvent(event: PaymentEvent): void;
  private validateConfiguration(): boolean;
}
```

#### ConfigurationManager Class

```typescript
class ConfigurationManager {
  public getPaymentConfig(): PaymentConfig;
  public setEnvironment(mode: 'test' | 'live'): void;
  public validateApiKeys(): boolean;
  public getWebhookSecret(): string;
}
```

### UI Components

#### PaymentButton Component

```typescript
interface PaymentButtonProps {
  products: PaymentProduct[];
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  onSuccess?: (paymentId: string) => void;
  onError?: (error: string) => void;
  className?: string;
}

const PaymentButton: React.FC<PaymentButtonProps>;
```

#### SubscriptionButton Component

```typescript
interface SubscriptionButtonProps {
  subscriptionProductId: string;
  planName: string;
  price: number;
  interval: 'monthly' | 'yearly';
  features?: string[];
  onSubscriptionCreated?: (subscriptionId: string) => void;
  onError?: (error: string) => void;
}

const SubscriptionButton: React.FC<SubscriptionButtonProps>;
```

#### PaymentStatus Component

```typescript
interface PaymentStatusProps {
  paymentId?: string;
  status: 'pending' | 'processing' | 'succeeded' | 'failed';
  amount?: number;
  currency?: string;
  onRetry?: () => void;
}

const PaymentStatus: React.FC<PaymentStatusProps>;
```

### Hook Components

#### usePayment Hook

```typescript
interface UsePaymentReturn {
  openCheckout: (options: CheckoutOptions) => Promise<void>;
  closeCheckout: () => void;
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  lastPaymentEvent: PaymentEvent | null;
}

const usePayment: () => UsePaymentReturn;
```

#### useSubscription Hook

```typescript
interface UseSubscriptionReturn {
  createSubscription: (productId: string) => Promise<void>;
  cancelSubscription: (subscriptionId: string) => Promise<void>;
  subscriptions: Subscription[];
  isLoading: boolean;
  error: string | null;
}

const useSubscription: () => UseSubscriptionReturn;
```

## Data Models

### Payment Models

```typescript
// Payment Record
interface Payment {
  id: string;
  status: 'pending' | 'processing' | 'succeeded' | 'failed';
  amount: number;
  currency: string;
  customerId: string;
  productIds: string[];
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, any>;
}

// Subscription Model
interface Subscription {
  id: string;
  customerId: string;
  productId: string;
  status: 'active' | 'canceled' | 'past_due' | 'unpaid';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Customer Model
interface Customer {
  id: string;
  email: string;
  name?: string;
  payments: Payment[];
  subscriptions: Subscription[];
  createdAt: Date;
  updatedAt: Date;
}
```

### Configuration Models

```typescript
// Environment Configuration
interface EnvironmentConfig {
  development: {
    apiKey: string;
    webhookSecret: string;
    mode: 'test';
  };
  production: {
    apiKey: string;
    webhookSecret: string;
    mode: 'live';
  };
}

// Feature Flags
interface PaymentFeatureFlags {
  enableSubscriptions: boolean;
  enableApplePay: boolean;
  enableGooglePay: boolean;
  enableTestMode: boolean;
}
```

## Error Handling

### Error Types

```typescript
enum PaymentErrorType {
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  PAYMENT_DECLINED = 'PAYMENT_DECLINED',
  WEBHOOK_ERROR = 'WEBHOOK_ERROR',
  SDK_ERROR = 'SDK_ERROR'
}

interface PaymentError {
  type: PaymentErrorType;
  message: string;
  code?: string;
  details?: Record<string, any>;
  timestamp: Date;
}
```

### Error Handling Strategy

1. **Configuration Errors**: Validate API keys and environment settings on initialization
2. **Network Errors**: Implement retry logic with exponential backoff
3. **Payment Errors**: Display user-friendly messages and provide retry options
4. **Webhook Errors**: Log errors and implement dead letter queue for failed webhooks
5. **SDK Errors**: Graceful fallback to error states with recovery options

### Error Recovery Mechanisms

- Automatic retry for transient network errors
- Manual retry buttons for failed payments
- Fallback to alternative payment methods when available
- Comprehensive error logging for debugging and monitoring

## Testing Strategy

### Unit Testing

- Test payment service methods with mocked SDK
- Test UI components with React Testing Library
- Test hooks with custom render utilities
- Test error handling scenarios with mock failures

### Integration Testing

- Test complete payment flows with test API keys
- Test webhook processing with mock payloads
- Test environment switching functionality
- Test error recovery mechanisms

### End-to-End Testing

- Test complete user payment journeys
- Test subscription creation and management
- Test payment failure and retry scenarios
- Test cross-browser compatibility

### Testing Tools and Frameworks

- **Unit Tests**: Vitest with React Testing Library
- **Integration Tests**: Custom test utilities with mocked services
- **E2E Tests**: Playwright or Cypress for full user flows
- **API Testing**: Test webhook endpoints with mock data

### Test Data Management

- Use Dodo Payments test card numbers for payment simulation
- Create test products and subscriptions for development
- Mock webhook payloads for various event types
- Implement test data cleanup utilities

## Security Considerations

### API Key Management

- Store API keys in environment variables
- Use different keys for development and production
- Implement key rotation procedures
- Never expose keys in client-side code

### Webhook Security

- Verify webhook signatures using the webhook secret
- Implement timestamp validation to prevent replay attacks
- Use HTTPS for all webhook endpoints
- Log security events for monitoring

### Data Protection

- Never store sensitive payment information
- Use HTTPS for all API communications
- Implement proper CORS policies
- Follow PCI DSS compliance guidelines through Dodo Payments

### Input Validation

- Validate all payment parameters before processing
- Sanitize user inputs to prevent injection attacks
- Implement rate limiting for payment requests
- Validate webhook payloads against expected schemas

## Performance Optimization

### SDK Loading

- Load Dodo Payments SDK asynchronously
- Implement lazy loading for payment components
- Cache SDK initialization to avoid repeated loads
- Optimize bundle size by importing only required modules

### State Management

- Use TanStack Query for caching payment data
- Implement optimistic updates for better UX
- Debounce payment button clicks to prevent double submissions
- Cache configuration data to reduce API calls

### Network Optimization

- Implement request deduplication
- Use appropriate cache headers for static resources
- Minimize payload sizes for webhook processing
- Implement connection pooling for high-volume scenarios

## Monitoring and Analytics

### Payment Metrics

- Track payment success and failure rates
- Monitor payment processing times
- Track subscription conversion rates
- Monitor webhook processing success rates

### Error Monitoring

- Log all payment errors with context
- Implement alerting for critical payment failures
- Track error patterns and trends
- Monitor API response times and availability

### User Experience Metrics

- Track checkout abandonment rates
- Monitor payment completion times
- Measure user satisfaction with payment flow
- Track mobile vs desktop payment success rates

### Logging Strategy

- Structured logging with consistent format
- Include correlation IDs for request tracking
- Log payment events without sensitive data
- Implement log aggregation and search capabilities
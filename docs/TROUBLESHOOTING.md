# Dodo Payments Troubleshooting Guide

This guide helps you diagnose and resolve common issues with the Dodo Payments integration.

## Table of Contents

- [Quick Diagnostics](#quick-diagnostics)
- [Configuration Issues](#configuration-issues)
- [Payment Flow Issues](#payment-flow-issues)
- [Webhook Issues](#webhook-issues)
- [UI/UX Issues](#uiux-issues)
- [Performance Issues](#performance-issues)
- [Security Issues](#security-issues)
- [Development Issues](#development-issues)
- [Production Issues](#production-issues)

## Quick Diagnostics

### Configuration Check

Run this in your browser console to quickly check your configuration:

```javascript
// Check if configuration utilities are available
if (window.dodoPaymentsConfig) {
  // Run comprehensive configuration check
  window.dodoPaymentsConfig.check();
  
  // Quick health check
  const isHealthy = window.dodoPaymentsConfig.health();
  console.log('Configuration healthy:', isHealthy);
  
  // Test webhook connectivity
  window.dodoPaymentsConfig.testWebhook();
} else {
  console.log('Configuration utilities not available. Check if ConfigurationCLI is loaded.');
}
```

### Environment Verification

```typescript
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

const configManager = new ConfigurationManager();

console.log('Environment:', configManager.getCurrentEnvironment());
console.log('Mode:', configManager.getCurrentMode());
console.log('API Keys Valid:', configManager.validateApiKeys());
console.log('Webhook URL:', configManager.getWebhookUrl());

const errors = configManager.getConfigurationErrors();
if (errors.length > 0) {
  console.error('Configuration errors:', errors);
}
```

## Configuration Issues

### Issue: "Invalid API Key Format"

**Symptoms:**
- Payment overlay doesn't open
- Console error: "Invalid API key format"
- Configuration validation fails

**Diagnosis:**
```typescript
const configManager = new ConfigurationManager();
const validation = configManager.getComprehensiveValidation();
console.log('Validation errors:', validation.errors);
```

**Solutions:**

1. **Check API Key Format:**
   ```bash
   # Test keys should start with:
   test_pk_... or pk_test_...
   
   # Live keys should start with:
   live_pk_... or pk_live_...
   ```

2. **Verify Environment Variables:**
   ```bash
   # Check your .env file
   VITE_DODO_PAYMENTS_API_KEY_TEST=test_pk_your_key_here
   VITE_DODO_PAYMENTS_API_KEY_LIVE=live_pk_your_key_here
   ```

3. **Check for Extra Characters:**
   - Remove any trailing spaces or newlines
   - Ensure no quotes are included in the key value

### Issue: "Webhook Secret Not Configured"

**Symptoms:**
- Webhook events not processed
- Security validation fails
- Console warning about missing webhook secret

**Solutions:**

1. **Set Webhook Secrets:**
   ```bash
   # In your .env file
   VITE_DODO_PAYMENTS_WEBHOOK_SECRET_TEST=whsec_test_your_secret
   VITE_DODO_PAYMENTS_WEBHOOK_SECRET_LIVE=whsec_live_your_secret
   ```

2. **Verify Webhook Secret Format:**
   - Should start with `whsec_`
   - Should be at least 20 characters long

### Issue: "Environment Detection Wrong"

**Symptoms:**
- Wrong API keys being used
- Test mode in production or vice versa

**Solutions:**

1. **Explicit Environment Setting:**
   ```bash
   NODE_ENV=production
   VITE_DODO_PAYMENTS_MODE=live
   ```

2. **Manual Environment Override:**
   ```typescript
   const configManager = new ConfigurationManager();
   configManager.setEnvironment('live'); // or 'test'
   ```

## Payment Flow Issues

### Issue: Payment Overlay Not Opening

**Symptoms:**
- Button click doesn't open payment overlay
- No error messages shown
- Console shows no errors

**Diagnosis:**
```typescript
import { usePayment } from '@/hooks/usePayment';

function DiagnosticComponent() {
  const { openCheckout, isLoading, error, isOpen } = usePayment();
  
  const testPayment = async () => {
    console.log('Before openCheckout - isLoading:', isLoading, 'isOpen:', isOpen);
    
    try {
      await openCheckout({
        products: [{ productId: 'test_product', quantity: 1 }]
      });
      console.log('After openCheckout - isOpen:', isOpen);
    } catch (err) {
      console.error('openCheckout error:', err);
    }
  };

  return <button onClick={testPayment}>Test Payment</button>;
}
```

**Solutions:**

1. **Check Product ID:**
   ```typescript
   // Verify product exists in Dodo Payments dashboard
   const products = [{ productId: 'valid_product_id', quantity: 1 }];
   ```

2. **Verify SDK Loading:**
   ```javascript
   // Check if Dodo Payments SDK is loaded
   console.log('Dodo SDK loaded:', typeof window.DodoPayments !== 'undefined');
   ```

3. **Check Browser Console:**
   - Look for JavaScript errors
   - Check network requests for failed API calls
   - Verify no ad blockers are interfering

### Issue: Payment Succeeds But User Not Redirected

**Symptoms:**
- Payment completes successfully
- User remains on payment page
- Success page not reached

**Solutions:**

1. **Check Redirect URL Configuration:**
   ```typescript
   await openCheckout({
     products: [{ productId: 'product_id', quantity: 1 }],
     redirectUrl: 'https://yourdomain.com/payment-success' // Full URL required
   });
   ```

2. **Verify Success Page Exists:**
   - Ensure the success page route is configured
   - Check for any routing issues

3. **Handle Payment Events:**
   ```typescript
   const { lastPaymentEvent } = usePayment();
   
   useEffect(() => {
     if (lastPaymentEvent?.event_type === 'checkout.redirect') {
       // Handle redirect manually if needed
       window.location.href = '/payment-success';
     }
   }, [lastPaymentEvent]);
   ```

### Issue: Payment Fails with "Payment Declined"

**Symptoms:**
- Payment form shows "Payment declined" error
- Valid test card numbers fail

**Solutions:**

1. **Use Correct Test Card Numbers:**
   ```javascript
   const TEST_CARDS = {
     SUCCESS: '4242424242424242',
     DECLINE: '4000000000000002',
     INSUFFICIENT_FUNDS: '4000000000009995'
   };
   ```

2. **Check Payment Mode:**
   ```typescript
   // Ensure you're in test mode for testing
   const configManager = new ConfigurationManager();
   console.log('Current mode:', configManager.getCurrentMode());
   ```

3. **Verify Product Configuration:**
   - Check product is active in Dodo Payments dashboard
   - Verify pricing and currency settings

## Webhook Issues

### Issue: Webhooks Not Being Received

**Symptoms:**
- Payment succeeds but database not updated
- Subscription events not processed
- Webhook endpoint returns 404

**Diagnosis:**
```bash
# Test webhook endpoint manually
curl -X POST https://your-project.supabase.co/functions/v1/dodo-webhook-handler \
  -H "Content-Type: application/json" \
  -d '{"type": "test", "data": {"test": true}}'
```

**Solutions:**

1. **Verify Webhook URL:**
   ```bash
   # Check webhook URL is accessible
   VITE_WEBHOOK_HANDLER_URL_PROD=https://your-project.supabase.co/functions/v1/dodo-webhook-handler
   ```

2. **Check Supabase Edge Function:**
   ```bash
   # Deploy webhook handler
   supabase functions deploy dodo-webhook-handler
   
   # Check function logs
   supabase functions logs dodo-webhook-handler
   ```

3. **Verify Webhook Configuration in Dodo Dashboard:**
   - Ensure webhook URL is configured in Dodo Payments dashboard
   - Check webhook events are enabled

### Issue: Webhook Signature Verification Fails

**Symptoms:**
- Webhook endpoint receives requests but rejects them
- "Invalid signature" errors in logs

**Solutions:**

1. **Check Webhook Secret:**
   ```typescript
   // In your Supabase Edge Function
   const webhookSecret = Deno.env.get('DODO_WEBHOOK_SECRET');
   console.log('Webhook secret configured:', !!webhookSecret);
   ```

2. **Verify Signature Verification:**
   ```typescript
   // Ensure proper signature verification
   const signature = req.headers.get('dodo-signature');
   const isValid = verifyWebhookSignature(body, signature, webhookSecret);
   ```

## UI/UX Issues

### Issue: Payment Button Appears Broken

**Symptoms:**
- Button styling is incorrect
- Loading states not working
- Error messages not displaying

**Solutions:**

1. **Check CSS Classes:**
   ```tsx
   <PaymentButton
     className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
     products={[{ productId: 'product_id', quantity: 1 }]}
   >
     Pay Now
   </PaymentButton>
   ```

2. **Verify Loading States:**
   ```tsx
   const { isLoading } = usePayment();
   
   <button disabled={isLoading}>
     {isLoading ? 'Processing...' : 'Pay Now'}
   </button>
   ```

3. **Check Error Display:**
   ```tsx
   const { error } = usePayment();
   
   {error && (
     <div className="text-red-500 mt-2">
       {error}
     </div>
   )}
   ```

### Issue: Mobile Payment Experience Poor

**Symptoms:**
- Payment overlay doesn't fit mobile screen
- Touch interactions not working properly

**Solutions:**

1. **Ensure Responsive Design:**
   ```css
   /* Add mobile-specific styles */
   @media (max-width: 768px) {
     .payment-overlay {
       width: 100%;
       height: 100%;
     }
   }
   ```

2. **Test on Real Devices:**
   - Use browser dev tools mobile simulation
   - Test on actual mobile devices

## Performance Issues

### Issue: Slow Payment Overlay Loading

**Symptoms:**
- Long delay before payment overlay appears
- Poor user experience during payment initiation

**Solutions:**

1. **Preload Payment SDK:**
   ```typescript
   // Preload SDK in app initialization
   useEffect(() => {
     import('@/lib/payments/PaymentService');
   }, []);
   ```

2. **Optimize Bundle Size:**
   ```javascript
   // Use dynamic imports for payment components
   const PaymentButton = lazy(() => import('@/components/payments/PaymentButton'));
   ```

3. **Cache Configuration:**
   ```typescript
   // Cache payment configuration
   const configManager = useMemo(() => new ConfigurationManager(), []);
   ```

### Issue: Memory Leaks in Payment Components

**Symptoms:**
- Browser becomes slow after multiple payments
- Memory usage increases over time

**Solutions:**

1. **Proper Cleanup:**
   ```typescript
   useEffect(() => {
     return () => {
       // Cleanup payment listeners
      paymentService.cleanup();
     };
   }, []);
   ```

2. **Avoid Memory Leaks:**
   ```typescript
   // Use useCallback for event handlers
   const handlePayment = useCallback(async () => {
     await openCheckout({ products });
   }, [products, openCheckout]);
   ```

## Security Issues

### Issue: API Keys Exposed in Client

**Symptoms:**
- API keys visible in browser dev tools
- Security warnings in console

**Solutions:**

1. **Use Environment Variables:**
   ```bash
   # Never hardcode API keys
   VITE_DODO_PAYMENTS_API_KEY_TEST=your_test_key
   ```

2. **Verify Key Usage:**
   ```typescript
   // Only use publishable keys in frontend
   const apiKey = import.meta.env.VITE_DODO_PAYMENTS_API_KEY_TEST;
   console.log('Using publishable key:', apiKey.startsWith('pk_'));
   ```

### Issue: Webhook Security Vulnerabilities

**Symptoms:**
- Webhook endpoints accepting unsigned requests
- Potential for webhook replay attacks

**Solutions:**

1. **Always Verify Signatures:**
   ```typescript
   // In webhook handler
   const signature = req.headers.get('dodo-signature');
   if (!verifySignature(body, signature, webhookSecret)) {
     return new Response('Invalid signature', { status: 401 });
   }
   ```

2. **Implement Timestamp Validation:**
   ```typescript
   // Check timestamp to prevent replay attacks
   const timestamp = req.headers.get('dodo-timestamp');
   const currentTime = Math.floor(Date.now() / 1000);
   if (Math.abs(currentTime - parseInt(timestamp)) > 300) { // 5 minutes
     return new Response('Request too old', { status: 401 });
   }
   ```

## Development Issues

### Issue: Hot Reload Breaks Payment State

**Symptoms:**
- Payment state resets during development
- Inconsistent behavior during hot reload

**Solutions:**

1. **Persist Payment State:**
   ```typescript
   // Use sessionStorage for development
   const [paymentState, setPaymentState] = useState(() => {
     if (process.env.NODE_ENV === 'development') {
       const saved = sessionStorage.getItem('payment-state');
       return saved ? JSON.parse(saved) : initialState;
     }
     return initialState;
   });
   ```

2. **Handle Development Mode:**
   ```typescript
   useEffect(() => {
     if (process.env.NODE_ENV === 'development') {
       // Development-specific initialization
     }
   }, []);
   ```

### Issue: TypeScript Errors with Payment Types

**Symptoms:**
- TypeScript compilation errors
- Missing type definitions

**Solutions:**

1. **Import Correct Types:**
   ```typescript
   import type { 
     PaymentConfig, 
     PaymentProduct, 
     CheckoutOptions 
   } from '@/lib/payments/types';
   ```

2. **Extend Types if Needed:**
   ```typescript
   // Extend existing types for custom use cases
   interface CustomPaymentProduct extends PaymentProduct {
     customField?: string;
   }
   ```

## Production Issues

### Issue: Payments Work in Development But Fail in Production

**Symptoms:**
- Development environment works perfectly
- Production payments fail consistently

**Solutions:**

1. **Check Environment Configuration:**
   ```bash
   # Verify production environment variables
   NODE_ENV=production
   VITE_DODO_PAYMENTS_MODE=live
   VITE_DODO_PAYMENTS_API_KEY_LIVE=live_pk_your_key
   ```

2. **Verify SSL Configuration:**
   - Ensure HTTPS is properly configured
   - Check SSL certificate validity

3. **Check CORS Settings:**
   ```javascript
   // Verify CORS configuration allows your domain
   const allowedOrigins = ['https://yourdomain.com'];
   ```

### Issue: High Payment Failure Rate in Production

**Symptoms:**
- Unusually high payment failure rate
- Users reporting payment issues

**Solutions:**

1. **Monitor Payment Analytics:**
   ```typescript
   // Add payment analytics
   const handlePaymentError = (error: PaymentError) => {
     analytics.track('payment_failed', {
       error_type: error.type,
       error_message: error.message,
       product_id: productId
     });
   };
   ```

2. **Implement Retry Logic:**
   ```typescript
   const handlePaymentWithRetry = async (maxRetries = 3) => {
     for (let i = 0; i < maxRetries; i++) {
       try {
         await openCheckout({ products });
         break;
       } catch (error) {
         if (i === maxRetries - 1) throw error;
         await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
       }
     }
   };
   ```

## Getting Additional Help

### Debug Information Collection

When reporting issues, include this debug information:

```typescript
// Run this in browser console and include output
const debugInfo = {
  environment: configManager.getCurrentEnvironment(),
  mode: configManager.getCurrentMode(),
  apiKeysValid: configManager.validateApiKeys(),
  webhookUrl: configManager.getWebhookUrl(),
  validation: configManager.getComprehensiveValidation(),
  security: configManager.getSecurityAudit(),
  featureFlags: configManager.getFeatureFlags(),
  userAgent: navigator.userAgent,
  timestamp: new Date().toISOString()
};

console.log('Debug Info:', JSON.stringify(debugInfo, null, 2));
```

### Support Channels

1. **Documentation**: Check the [Configuration Guide](./CONFIGURATION.md) and [Usage Guide](./USAGE.md)
2. **Dodo Payments Support**: Contact through their dashboard
3. **Browser Console**: Always check for error messages
4. **Network Tab**: Monitor API requests and responses
5. **Supabase Logs**: Check Edge Function logs for webhook issues

### Common Debug Commands

```bash
# Check Supabase function logs
supabase functions logs dodo-webhook-handler

# Test webhook endpoint
curl -X POST your-webhook-url -H "Content-Type: application/json" -d '{"test": true}'

# Check environment variables
echo $VITE_DODO_PAYMENTS_MODE
echo $NODE_ENV

# Verify SSL certificate
openssl s_client -connect yourdomain.com:443 -servername yourdomain.com
```

Remember to never share actual API keys or sensitive information when seeking help. Use placeholder values or redacted versions of your configuration.
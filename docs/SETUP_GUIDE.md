# Dodo Payments Integration Setup Guide

This guide will walk you through setting up the Dodo Payments integration in your development environment and preparing for production deployment.

## Prerequisites

- Node.js 18+ installed
- A Dodo Payments account with API access
- A Supabase project set up
- Basic knowledge of React and TypeScript

## Step-by-Step Setup

### 1. Environment Configuration

#### Copy Environment Template
```bash
cp .env.example .env
```

#### Configure Basic Settings
Open `.env` and update the following required variables:

```bash
# Set your environment
NODE_ENV=development

# Supabase Configuration
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

# Payment Mode
VITE_DODO_PAYMENTS_MODE=test
```

### 2. Get Dodo Payments API Keys

#### Sign Up and Create Project
1. Visit [Dodo Payments Dashboard](https://dashboard.dodopayments.com)
2. Sign up or log in to your account
3. Create a new project or select an existing one

#### Get Test API Keys
1. Navigate to **API Keys** section
2. Copy your **Test Publishable Key** (starts with `test_pk_`)
3. Copy your **Test Webhook Secret** (starts with `whsec_test_`)

#### Update Environment Variables
```bash
# Test Environment Keys
VITE_DODO_PAYMENTS_API_KEY_TEST=test_pk_your_test_key_here
VITE_DODO_PAYMENTS_WEBHOOK_SECRET_TEST=whsec_test_your_webhook_secret_here
```

### 3. Set Up Supabase Edge Functions

#### Deploy Webhook Handler
```bash
# Navigate to your project root
cd your-project

# Deploy the webhook handler function
supabase functions deploy dodo-webhook-handler
```

#### Configure Webhook URL
Update your `.env` with the webhook URL:
```bash
VITE_WEBHOOK_HANDLER_URL_DEV=http://localhost:54321/functions/v1/dodo-webhook-handler
```

### 4. Install Dependencies

```bash
npm install
```

### 5. Test Configuration

#### Run Configuration Validation
```typescript
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

const configManager = new ConfigurationManager();

// Test configuration
console.log('Environment:', configManager.getCurrentEnvironment());
console.log('Mode:', configManager.getCurrentMode());
console.log('API Keys Valid:', configManager.validateApiKeys());

// Check for errors
const errors = configManager.getConfigurationErrors();
if (errors.length > 0) {
  console.error('Configuration errors:', errors);
} else {
  console.log('✅ Configuration is valid!');
}
```

#### Start Development Server
```bash
npm run dev
```

### 6. Test Payment Flow

#### Create Test Payment
```typescript
import { usePayment } from '@/hooks/usePayment';

function TestPayment() {
  const { openCheckout, isLoading, error } = usePayment();

  const handleTestPayment = async () => {
    try {
      await openCheckout({
        products: [{
          productId: 'test_product_id',
          quantity: 1
        }]
      });
    } catch (err) {
      console.error('Payment failed:', err);
    }
  };

  return (
    <button onClick={handleTestPayment} disabled={isLoading}>
      {isLoading ? 'Loading...' : 'Test Payment'}
    </button>
  );
}
```

#### Use Test Card Numbers
For testing, use these test card numbers:
- **Success**: `4242424242424242`
- **Decline**: `4000000000000002`
- **Insufficient Funds**: `4000000000009995`

## Production Setup

### 1. Get Production API Keys

#### Get Live API Keys
1. In Dodo Payments Dashboard, switch to **Live** mode
2. Copy your **Live Publishable Key** (starts with `live_pk_`)
3. Copy your **Live Webhook Secret** (starts with `whsec_live_`)

#### Update Production Environment
```bash
# Production Environment Keys
VITE_DODO_PAYMENTS_API_KEY_LIVE=live_pk_your_live_key_here
VITE_DODO_PAYMENTS_WEBHOOK_SECRET_LIVE=whsec_live_your_webhook_secret_here

# Production Webhook URL
VITE_WEBHOOK_HANDLER_URL_PROD=https://your-project.supabase.co/functions/v1/dodo-webhook-handler
```

### 2. Configure Production Environment

```bash
# Production Settings
NODE_ENV=production
VITE_DODO_PAYMENTS_MODE=live

# Enable Security Features
VITE_ENABLE_STRICT_VALIDATION=true
VITE_ENABLE_SECURITY_AUDIT=true
```

### 3. Deploy to Production

#### Build Application
```bash
npm run build
```

#### Deploy Supabase Functions
```bash
supabase functions deploy dodo-webhook-handler --project-ref your-project-ref
```

#### Set Environment Variables
Set your production environment variables in your hosting platform (Vercel, Netlify, etc.)

### 4. Production Testing

#### Test with Real Cards
Use real credit card numbers for final testing (small amounts recommended)

#### Monitor Webhooks
Check webhook delivery in Dodo Payments Dashboard

## Verification Checklist

### Development Environment
- [ ] Environment variables configured
- [ ] Test API keys working
- [ ] Webhook handler deployed locally
- [ ] Payment flow works with test cards
- [ ] Configuration validation passes
- [ ] No console errors

### Production Environment
- [ ] Production API keys configured
- [ ] Live webhook URL accessible
- [ ] SSL certificate valid
- [ ] Security features enabled
- [ ] Real payment test successful
- [ ] Webhook events processed correctly
- [ ] Error monitoring set up

## Common Issues and Solutions

### Issue: "Invalid API Key"
**Solution**: 
- Verify API key format (test keys start with `test_pk_`, live keys with `live_pk_`)
- Check for extra spaces or characters
- Ensure you're using the correct key for your environment

### Issue: "Webhook Not Receiving Events"
**Solution**:
- Verify webhook URL is accessible
- Check Supabase Edge Function logs
- Ensure webhook secret matches
- Test webhook endpoint manually

### Issue: "Payment Overlay Not Opening"
**Solution**:
- Check browser console for JavaScript errors
- Verify Dodo Payments SDK is loaded
- Check network requests for API calls
- Ensure product IDs are valid

### Issue: "Environment Detection Wrong"
**Solution**:
- Set `NODE_ENV` explicitly
- Check `VITE_DODO_PAYMENTS_MODE` setting
- Clear browser cache and restart dev server

## Advanced Configuration

### Custom Webhook Processing
```typescript
// Custom webhook event handler
export const handleCustomWebhook = async (event: WebhookEvent) => {
  switch (event.type) {
    case 'payment.succeeded':
      // Custom success logic
      break;
    case 'subscription.created':
      // Custom subscription logic
      break;
  }
};
```

### Feature Flag Management
```typescript
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

const configManager = new ConfigurationManager();

// Check feature availability
if (configManager.isFeatureEnabled('enableSubscriptions')) {
  // Show subscription options
}

// Update feature flags
configManager.updateFeatureFlags({
  enableApplePay: false,
  enableGooglePay: true
});
```

### Security Audit
```typescript
const audit = configManager.getSecurityAudit();
if (!audit.passed) {
  console.warn('Security issues:', audit.issues);
  // Handle security issues
}
```

## Getting Help

### Documentation
- [Dodo Payments API Documentation](https://docs.dodopayments.com)
- [Configuration Guide](./CONFIGURATION.md)
- [Usage Documentation](./USAGE.md)

### Support Channels
- Check browser console for error messages
- Review Supabase Edge Function logs
- Contact Dodo Payments support for API issues
- Check GitHub issues for common problems

### Debug Mode
Enable debug logging:
```bash
VITE_LOG_LEVEL=debug
VITE_ENABLE_PAYMENT_LOGGING=true
```

## Next Steps

After completing the setup:

1. **Read the [Usage Documentation](./USAGE.md)** for component examples
2. **Review the [Configuration Guide](./CONFIGURATION.md)** for advanced settings
3. **Set up monitoring and alerts** for production
4. **Implement error handling** for your specific use cases
5. **Test thoroughly** with various payment scenarios

## Security Reminders

- ✅ Never commit `.env` files to version control
- ✅ Use different API keys for development and production
- ✅ Enable HTTPS for all production environments
- ✅ Regularly rotate API keys and webhook secrets
- ✅ Monitor webhook signatures and validate all requests
- ❌ Never expose API keys in client-side code
- ❌ Don't use live keys in development environments
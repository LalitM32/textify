# Dodo Payments Configuration Guide

This guide covers the complete configuration setup for the Dodo Payments integration, including environment variables, API key management, webhook configuration, and security settings.

## Table of Contents

- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [API Key Management](#api-key-management)
- [Webhook Configuration](#webhook-configuration)
- [Security Configuration](#security-configuration)
- [Feature Flags](#feature-flags)
- [Environment Switching](#environment-switching)
- [Troubleshooting](#troubleshooting)

## Quick Start

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Fill in your Dodo Payments API keys and webhook secrets in `.env`

3. Configure your Supabase project URL and keys

4. Set up webhook endpoints in your Supabase Edge Functions

5. Test the configuration using the validation utilities

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_DODO_PAYMENTS_API_KEY_TEST` | Test environment API key | `test_pk_...` |
| `VITE_DODO_PAYMENTS_API_KEY_LIVE` | Production environment API key | `live_pk_...` |
| `VITE_DODO_PAYMENTS_WEBHOOK_SECRET_TEST` | Test webhook secret | `whsec_test_...` |
| `VITE_DODO_PAYMENTS_WEBHOOK_SECRET_LIVE` | Production webhook secret | `whsec_live_...` |
| `VITE_SUPABASE_URL` | Supabase project URL | `https://xxx.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase anonymous key | `eyJ...` |

### Optional Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_DODO_PAYMENTS_MODE` | Payment mode (`test` or `live`) | `test` |
| `NODE_ENV` | Application environment | `development` |
| `VITE_ENABLE_SUBSCRIPTIONS` | Enable subscription features | `true` |
| `VITE_ENABLE_APPLE_PAY` | Enable Apple Pay | `true` |
| `VITE_ENABLE_GOOGLE_PAY` | Enable Google Pay | `true` |
| `VITE_LOG_LEVEL` | Logging level | `info` |

## API Key Management

### Getting Your API Keys

1. **Sign up for Dodo Payments**: Visit [Dodo Payments Dashboard](https://dashboard.dodopayments.com)
2. **Create a new project** or select an existing one
3. **Navigate to API Keys** section
4. **Copy your keys**:
   - Test keys start with `test_pk_`
   - Live keys start with `live_pk_`

### Key Security Best Practices

- ✅ Store keys in environment variables, never in code
- ✅ Use different keys for development and production
- ✅ Rotate keys regularly
- ✅ Monitor key usage in the Dodo Payments dashboard
- ❌ Never commit keys to version control
- ❌ Never expose keys in client-side code

### Key Validation

The system automatically validates API keys on initialization:

```typescript
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

const configManager = new ConfigurationManager();

// Validate current configuration
if (!configManager.validateApiKeys()) {
  console.error('Invalid API key configuration');
  // Handle error appropriately
}
```

## Webhook Configuration

### Setting Up Webhooks

1. **Configure webhook endpoints** in your Supabase Edge Functions
2. **Set webhook URLs** in environment variables
3. **Configure webhook secrets** for signature verification

### Webhook URLs by Environment

#### Development Environment
```bash
VITE_WEBHOOK_HANDLER_URL_DEV=http://localhost:54321/functions/v1/dodo-webhook-handler
```

#### Production Environment
```bash
VITE_WEBHOOK_HANDLER_URL_PROD=https://your-project.supabase.co/functions/v1/dodo-webhook-handler
```

### Webhook Security

Webhooks are secured using signature verification:

```typescript
// Webhook signature verification is handled automatically
// in the Supabase Edge Function using the webhook secret
```

### Supported Webhook Events

- `payment.succeeded` - Payment completed successfully
- `payment.failed` - Payment failed
- `subscription.created` - New subscription created
- `subscription.updated` - Subscription modified
- `subscription.canceled` - Subscription canceled

## Security Configuration

### Security Features

The integration includes several security features:

1. **API Key Validation**: Automatic validation of API key format and authenticity
2. **Webhook Signature Verification**: All webhooks are verified using HMAC signatures
3. **Input Sanitization**: All user inputs are sanitized before processing
4. **Environment Isolation**: Strict separation between test and production environments

### Security Audit

Run a security audit of your configuration:

```typescript
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

const configManager = new ConfigurationManager();
const audit = configManager.getSecurityAudit();

if (!audit.passed) {
  console.warn('Security issues found:', audit.issues);
}
```

### Security Environment Variables

```bash
# Enable strict validation (recommended for production)
VITE_ENABLE_STRICT_VALIDATION=true

# Enable security auditing
VITE_ENABLE_SECURITY_AUDIT=true
```

## Feature Flags

Control payment features using environment variables:

### Subscription Features
```bash
# Enable subscription payments
VITE_ENABLE_SUBSCRIPTIONS=true
```

### Payment Methods
```bash
# Enable Apple Pay
VITE_ENABLE_APPLE_PAY=true

# Enable Google Pay
VITE_ENABLE_GOOGLE_PAY=true
```

### Development Features
```bash
# Enable test mode (allows test card numbers)
VITE_ENABLE_TEST_MODE=true
```

## Environment Switching

### Automatic Environment Detection

The system automatically detects the environment based on:

1. `NODE_ENV` environment variable
2. `VITE_DODO_PAYMENTS_MODE` setting
3. Vite's development mode detection

### Manual Environment Switching

```typescript
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

const configManager = new ConfigurationManager();

// Switch to test mode
configManager.setEnvironment('test');

// Switch to live mode
configManager.setEnvironment('live');

// Check current environment
const currentEnv = configManager.getCurrentEnvironment();
console.log('Current environment:', currentEnv);
```

### Environment-Specific Configuration

```typescript
// Get configuration for specific environment
const devConfig = configManager.validateEnvironmentConfig('development');
const prodConfig = configManager.validateEnvironmentConfig('production');
```

## Configuration Validation

### Validate Complete Configuration

```typescript
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

const configManager = new ConfigurationManager();

// Get validation details
const validation = configManager.getValidationDetails();

if (!validation.isValid) {
  console.error('Configuration errors:', validation.errors);
}
```

### Check Configuration Errors

```typescript
const errors = configManager.getConfigurationErrors();
if (errors.length > 0) {
  console.error('Configuration issues:', errors);
}
```

## Troubleshooting

### Common Configuration Issues

#### 1. Invalid API Keys
**Error**: `Invalid API key format`
**Solution**: Ensure your API keys start with `test_pk_` or `live_pk_`

#### 2. Missing Webhook Secret
**Error**: `Webhook secret not configured`
**Solution**: Set `VITE_DODO_PAYMENTS_WEBHOOK_SECRET_TEST` and `VITE_DODO_PAYMENTS_WEBHOOK_SECRET_LIVE`

#### 3. Environment Mismatch
**Error**: `Environment configuration mismatch`
**Solution**: Ensure `VITE_DODO_PAYMENTS_MODE` matches your intended environment

#### 4. Webhook URL Not Accessible
**Error**: `Webhook endpoint not reachable`
**Solution**: Verify your Supabase Edge Function is deployed and accessible

### Debug Configuration

```typescript
import { ConfigurationManager } from '@/lib/payments/ConfigurationManager';

const configManager = new ConfigurationManager();

// Get all configuration details for debugging
console.log('Current environment:', configManager.getCurrentEnvironment());
console.log('Current mode:', configManager.getCurrentMode());
console.log('API key valid:', configManager.validateApiKeys());
console.log('Configuration errors:', configManager.getConfigurationErrors());
```

### Reset Configuration

```typescript
// Reset to default configuration
configManager.resetToDefaults();
```

## Production Deployment Checklist

Before deploying to production:

- [ ] Set `NODE_ENV=production`
- [ ] Set `VITE_DODO_PAYMENTS_MODE=live`
- [ ] Configure production API keys
- [ ] Set production webhook URLs
- [ ] Enable strict validation
- [ ] Test webhook endpoints
- [ ] Verify security audit passes
- [ ] Test payment flows with live keys
- [ ] Monitor logs for errors

## Support

For additional help:

1. Check the [Dodo Payments Documentation](https://docs.dodopayments.com)
2. Review the troubleshooting section above
3. Check the browser console for detailed error messages
4. Verify your Supabase Edge Functions are properly deployed

## Security Notice

⚠️ **Important**: Never commit your `.env` file to version control. Always use environment variables or secure secret management systems for production deployments.
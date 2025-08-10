# Dodo Payments Integration - Deployment Summary

## 🚀 Successfully Deployed Edge Functions

### 1. Payment Processor Edge Function
- **Function Name**: `payment-processor`
- **Status**: ACTIVE
- **URL**: `https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/payment-processor`
- **Capabilities**:
  - Create payments
  - Create subscriptions
  - Get payment details
  - List payments

### 2. Webhook Handler Edge Function
- **Function Name**: `dodo-webhook-handler`
- **Status**: ACTIVE
- **URL**: `https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/dodo-webhook-handler`
- **Capabilities**:
  - Process Dodo Payments webhooks
  - Handle payment events (succeeded, failed, refunded)
  - Handle subscription events (created, updated, cancelled)
  - Store events in Supabase database

## 🔑 API Keys and Configuration

### Supabase Configuration
```env
SUPABASE_URL=https://lnckllmysrtzxyflcvun.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxuY2tsbG15c3J0enh5ZmxjdnVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0NjM0MjEsImV4cCI6MjA3MDAzOTQyMX0.jVDy18PWhw3p0XFTR-YZkkjDHdtiZ2OOuCtu-FQ1360
```

### Dodo Payments Configuration
```env
# You need to set these in your Supabase Edge Function secrets
DODO_API_KEY=your_dodo_api_key_here
DODO_WEBHOOK_SECRET=your_webhook_secret_here
```

## 📦 Available Products from Dodo Payments

### Subscription Products
1. **Pixora** - $7.00/month (Product ID: `pdt_ebCV2SHf1zZrxB8IlMpHa`)
2. **Pro** - $20.00/month (Product ID: `pdt_nYgdsmbwvDujGIBBlA9LE`)
3. **Ultra** - $40.00/month (Product ID: `pdt_APpHuTy5eP3DqNcs0WYR7`)
4. **Pro Yearly** - $240.00/year (Product ID: `pdt_YQbqHvroDI6wJrRhBkEwj`)
5. **Ultra Yearly** - $480.00/year (Product ID: `pdt_WAhDE7ydq4emw3hRu1dgp`)

## 🛠 How to Use

### 1. Client-Side Integration
Use the `EdgeFunctionClient` class in `src/lib/payments/EdgeFunctionClient.ts`:

```typescript
import { EdgeFunctionClient } from '@/lib/payments/EdgeFunctionClient';

const client = new EdgeFunctionClient(
  'https://lnckllmysrtzxyflcvun.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxuY2tsbG15c3J0enh5ZmxjdnVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0NjM0MjEsImV4cCI6MjA3MDAzOTQyMX0.jVDy18PWhw3p0XFTR-YZkkjDHdtiZ2OOuCtu-FQ1360'
);

// Create a subscription
const result = await client.createSubscription({
  productId: 'pdt_nYgdsmbwvDujGIBBlA9LE', // Pro plan
  quantity: 1,
  customerEmail: 'customer@example.com',
  customerName: 'John Doe',
  returnUrl: 'https://yourapp.com/success'
});
```

### 2. Webhook Configuration
Configure your Dodo Payments webhook endpoint:
- **Webhook URL**: `https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/dodo-webhook-handler`
- **Events to Subscribe**: All payment and subscription events

## 🗄 Database Schema Required

You'll need these tables in your Supabase database:

```sql
-- Payments table
CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  payment_id TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL,
  amount INTEGER,
  currency TEXT,
  customer_email TEXT,
  customer_name TEXT,
  metadata JSONB,
  processed_at TIMESTAMP WITH TIME ZONE,
  webhook_event JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Subscriptions table
CREATE TABLE subscriptions (
  id SERIAL PRIMARY KEY,
  subscription_id TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL,
  customer_email TEXT,
  customer_name TEXT,
  metadata JSONB,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  processed_at TIMESTAMP WITH TIME ZONE,
  webhook_event JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Subscription payments table
CREATE TABLE subscription_payments (
  id SERIAL PRIMARY KEY,
  subscription_id TEXT NOT NULL,
  payment_id TEXT,
  status TEXT NOT NULL,
  amount INTEGER,
  currency TEXT,
  processed_at TIMESTAMP WITH TIME ZONE,
  webhook_event JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## 🔧 Next Steps

1. **Set Environment Variables**: Add your Dodo API key to Supabase Edge Function secrets
2. **Create Database Tables**: Run the SQL schema above in your Supabase database
3. **Configure Webhooks**: Set up webhook endpoints in your Dodo Payments dashboard
4. **Test Integration**: Use the client library to create test payments/subscriptions
5. **Add Error Handling**: Implement proper error handling in your frontend

## 📞 Support

- Supabase Edge Functions: https://supabase.com/docs/guides/functions
- Dodo Payments API: https://docs.dodopayments.com/
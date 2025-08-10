# 🔧 Complete Setup Guide - What You Need to Add

## 1. 🔑 Supabase Edge Function Secrets (REQUIRED)

You need to add these secrets in your Supabase dashboard:

### How to Add Secrets:
1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project: **textbehind** (`lnckllmysrtzxyflcvun`)
3. Go to **Project Settings** → **Edge Functions**
4. Click **Add Secret** and add these:

```env
DODO_API_KEY=your_actual_dodo_api_key_here
DODO_WEBHOOK_SECRET=your_webhook_secret_here
```

### Where to Get These Values:
- **DODO_API_KEY**: Get from your Dodo Payments dashboard → API Keys section
- **DODO_WEBHOOK_SECRET**: Create in Dodo Payments dashboard → Webhooks section

## 2. 📦 Product IDs Available (Already Retrieved)

Here are your available products from Dodo Payments:

### Subscription Products:
```javascript
const PRODUCTS = {
  PIXORA: 'pdt_ebCV2SHf1zZrxB8IlMpHa',        // $7.00/month
  PRO: 'pdt_nYgdsmbwvDujGIBBlA9LE',           // $20.00/month  
  ULTRA: 'pdt_APpHuTy5eP3DqNcs0WYR7',         // $40.00/month
  PRO_YEARLY: 'pdt_YQbqHvroDI6wJrRhBkEwj',    // $240.00/year (20% off)
  ULTRA_YEARLY: 'pdt_WAhDE7ydq4emw3hRu1dgp',  // $480.00/year (20% off)
  
  // Legacy products (still active)
  AUREA_PREMIUM: 'pdt_U9vKC1kgkUv45Qt65lBdN', // $4.99/month
  AUREA_ELITE: 'pdt_zlreht1gt8DbqgbVYdEdH',   // $9.99/month
};
```

## 3. 🌐 Environment Variables (Already Set)

Your `.env.example` is already configured with:

```env
# ✅ Already configured - no changes needed
VITE_SUPABASE_URL=https://lnckllmysrtzxyflcvun.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# ✅ Edge Function URLs - already set
VITE_PAYMENT_PROCESSOR_URL=https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/payment-processor
VITE_WEBHOOK_HANDLER_URL=https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/dodo-webhook-handler
```

## 4. 🔗 Webhook Configuration in Dodo Dashboard

### Steps to Configure Webhooks:
1. Go to your Dodo Payments dashboard
2. Navigate to **Webhooks** section
3. Click **Add Webhook**
4. Set these values:

```
Webhook URL: https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/dodo-webhook-handler
Events to Subscribe:
  ✅ payment.succeeded
  ✅ payment.failed  
  ✅ payment.refunded
  ✅ subscription.created
  ✅ subscription.updated
  ✅ subscription.cancelled
  ✅ subscription.payment_succeeded
  ✅ subscription.payment_failed
```

## 5. 🧪 Testing Your Integration

### Create a `.env` file (copy from `.env.example`):
```bash
cp .env.example .env
```

### Add the PaymentTest component to test:
```tsx
// In your main page or create a test route
import PaymentTest from '@/components/PaymentTest';

function App() {
  return (
    <div>
      {/* Your existing app */}
      <PaymentTest />
    </div>
  );
}
```

## 6. 📋 Quick Checklist

- [ ] **Add Supabase secrets**: `DODO_API_KEY` and `DODO_WEBHOOK_SECRET`
- [ ] **Configure webhook** in Dodo dashboard with the URL above
- [ ] **Copy `.env.example` to `.env`** (no changes needed)
- [ ] **Add PaymentTest component** to your app for testing
- [ ] **Test a payment** using the component

## 7. 🚀 Ready to Use Code Examples

### Create a subscription:
```typescript
import { EdgeFunctionClient } from '@/lib/payments/EdgeFunctionClient';

const client = new EdgeFunctionClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

// Create Pro subscription ($20/month)
const result = await client.createSubscription({
  productId: 'pdt_nYgdsmbwvDujGIBBlA9LE',
  quantity: 1,
  customerEmail: 'user@example.com',
  customerName: 'John Doe',
  returnUrl: window.location.origin + '/success'
});

if (result.success && result.checkout_url) {
  // Redirect to checkout
  window.location.href = result.checkout_url;
}
```

## 🎯 Summary

**You only need to add 2 things:**
1. **Dodo API keys** as Supabase secrets
2. **Webhook URL** in Dodo dashboard

Everything else is already configured and ready to go! 🚀
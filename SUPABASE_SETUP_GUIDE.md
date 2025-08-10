# 🚀 Complete Supabase + DodoPayments Integration Setup

## 📋 Environment Variables You Need to Add

### 1. Supabase Dashboard → Settings → Environment Variables

Add these environment variables in your Supabase project dashboard:

```bash
# =============================================================================
# DODO PAYMENTS CONFIGURATION
# =============================================================================
DODO_API_KEY=your_dodo_api_key_here
DODO_WEBHOOK_SECRET=your_dodo_webhook_secret_here

# =============================================================================
# AI/ML CONFIGURATION  
# =============================================================================
GEMINI_API_KEY=your_gemini_api_key_here
```

### 2. Local .env File (for React App)

Create a `.env` file in your project root:

```bash
# =============================================================================
# SUPABASE CONFIGURATION
# =============================================================================
VITE_SUPABASE_URL=https://lnckllmysrtzxyflcvun.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxuY2tsbG15c3J0enh5ZmxjdnVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0NjM0MjEsImV4cCI6MjA3MDAzOTQyMX0.jVDy18PWhw3p0XFTR-YZkkjDHdtiZ2OOuCtu-FQ1360

# =============================================================================
# DODO PAYMENTS FRONTEND CONFIG
# =============================================================================
VITE_DODO_PAYMENTS_MODE=live
VITE_ENABLE_SUBSCRIPTIONS=true
VITE_ENABLE_APPLE_PAY=true
VITE_ENABLE_GOOGLE_PAY=true

# =============================================================================
# PRODUCT IDS (from your DodoPayments account)
# =============================================================================
VITE_PIXORA_PRODUCT_ID=pdt_ebCV2SHf1zZrxB8IlMpHa
VITE_PRO_PRODUCT_ID=pdt_nYgdsmbwvDujGIBBlA9LE
VITE_ULTRA_PRODUCT_ID=pdt_APpHuTy5eP3DqNcs0WYR7
```

## 🔑 Where to Get Your API Keys

### DodoPayments API Keys:
1. Go to [DodoPayments Dashboard](https://dashboard.dodopayments.com)
2. Navigate to **Settings** → **API Keys**
3. Copy your **Live API Key** (starts with `dodo_live_`)
4. Copy your **Webhook Secret** (for webhook verification)

### Gemini API Key:
1. Go to [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Create a new API key
3. Copy the key (starts with `AIza...`)

## 📊 Your Available Products

| Product Name | Product ID | Price | Type |
|-------------|------------|-------|------|
| **Pixora** | `pdt_ebCV2SHf1zZrxB8IlMpHa` | $7.00/month | Subscription |
| **Pro** | `pdt_nYgdsmbwvDujGIBBlA9LE` | $20.00/month | Subscription |
| **Ultra** | `pdt_APpHuTy5eP3DqNcs0WYR7` | $40.00/month | Subscription |
| **Pro Yearly** | `pdt_YQbqHvroDI6wJrRhBkEwj` | $240.00/year | Subscription |
| **Ultra Yearly** | `pdt_WAhDE7ydq4emw3hRu1dgp` | $480.00/year | Subscription |

## 🛠️ Setup Steps

### Step 1: Add Environment Variables to Supabase
1. Go to your [Supabase Dashboard](https://supabase.com/dashboard/project/lnckllmysrtzxyflcvun)
2. Navigate to **Settings** → **Environment Variables**
3. Add the three variables listed above

### Step 2: Create Local .env File
1. Copy the `.env.example` to `.env`
2. Fill in the values from the template above

### Step 3: Test the Integration
Run this command to test your setup:
```bash
npm run dev
```

## 🔧 Edge Functions Configuration

Your Supabase project has 3 Edge Functions that are already configured:

### 1. `agent-image-edit`
- **Purpose**: AI image editing with Gemini
- **Needs**: `GEMINI_API_KEY`
- **URL**: `https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/agent-image-edit`

### 2. `payment-processor`  
- **Purpose**: Handle DodoPayments API calls
- **Needs**: `DODO_API_KEY`
- **URL**: `https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/payment-processor`

### 3. `dodo-webhook-handler`
- **Purpose**: Process payment webhooks
- **Needs**: `DODO_WEBHOOK_SECRET`
- **URL**: `https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/dodo-webhook-handler`

## 🔒 Security Status

✅ **Database Security**: All tables secured with RLS  
✅ **Storage Security**: Images bucket private and secured  
✅ **Performance**: All RLS policies optimized  
✅ **Payment Security**: Service role access only  

## 🎯 Next Steps

1. **Add the environment variables** to Supabase Dashboard
2. **Create your local .env file** with the values above
3. **Test a payment** using the Pixora product ID
4. **Set up webhooks** in DodoPayments dashboard pointing to your webhook handler
5. **Configure Gemini API** for AI image editing features

## 🚨 Important Notes

- **Never commit** your `.env` file to version control
- **Use test mode** during development by changing `VITE_DODO_PAYMENTS_MODE=test`
- **Webhook URL** for DodoPayments: `https://lnckllmysrtzxyflcvun.supabase.co/functions/v1/dodo-webhook-handler`
- **Service Role Key** is already configured in your Edge Functions

Your integration is ready to go! 🎉
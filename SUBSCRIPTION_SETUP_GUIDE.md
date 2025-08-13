# Subscription Management System Setup Guide

This guide will help you set up the complete trial and subscription management system for your SaaS platform.

## Overview

The system provides:
- **3-day free trial** for new users starting from account creation
- **Subscription blocking** when trial/subscription expires
- **Plus Plan subscription** management via Dodo Payments
- **Automatic subscription activation** via webhooks
- **Real-time subscription status** checking

## Prerequisites

1. **Supabase Project** - Set up and configured
2. **Dodo Payments Account** - With API keys configured
3. **Plus Plan Product** - Created in Dodo Payments dashboard

## Installation Steps

### 1. Install Dependencies

```bash
node install-dependencies.js
```

Or manually:
```bash
npm install date-fns
```

### 2. Database Setup

Run the migration to create subscription tables:

```bash
# If using Supabase CLI
supabase db push

# Or apply the migration manually in Supabase dashboard
# Copy content from: supabase/migrations/20240102000000_create_user_trials_and_subscriptions.sql
```

### 3. Configure Product IDs

Update the following files with your actual Dodo Payments product IDs:

**src/components/SubscriptionBlocker.tsx:**
```typescript
const PLUS_PLAN_PRODUCT_ID = 'pdt_YOUR_ACTUAL_PRODUCT_ID';
```

**src/pages/Subscription.tsx:**
```typescript
const PLUS_PLAN_PRODUCT_ID = 'pdt_YOUR_ACTUAL_PRODUCT_ID';
```

**src/lib/subscription/WebhookHandler.ts:**
```typescript
const productPlanMap: Record<string, 'plus'> = {
  'pdt_YOUR_ACTUAL_PRODUCT_ID': 'plus',
};
```

### 4. Set Up Webhooks

Configure webhooks in your Dodo Payments dashboard to point to your application:

**Webhook URL:** `https://yourdomain.com/api/webhooks/dodo`

**Events to subscribe to:**
- `payment.succeeded`
- `subscription.active`
- `subscription.renewed`
- `subscription.cancelled`
- `subscription.expired`

### 5. Create Webhook Endpoint

Create an API endpoint to handle Dodo Payments webhooks:

```typescript
// pages/api/webhooks/dodo.ts (Next.js) or equivalent
import { SubscriptionWebhookHandler } from '@/lib/subscription/WebhookHandler';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const event = req.body;
    const success = await SubscriptionWebhookHandler.processWebhookEvent(event);
    
    if (success) {
      res.status(200).json({ received: true });
    } else {
      res.status(400).json({ error: 'Failed to process webhook' });
    }
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
```

## Usage

### Protecting Routes

Wrap any route that requires subscription access with `SubscriptionGuard`:

```tsx
import { SubscriptionGuard } from '@/components/SubscriptionGuard';

function ProtectedPage() {
  return (
    <SubscriptionGuard>
      <YourProtectedContent />
    </SubscriptionGuard>
  );
}
```

### Checking Subscription Status

Use the `useSubscription` hook to check subscription status:

```tsx
import { useSubscription } from '@/hooks/use-subscription';

function MyComponent() {
  const { 
    hasAccess, 
    isTrialActive, 
    isSubscriptionActive, 
    trialDaysRemaining,
    subscriptionStatus 
  } = useSubscription();

  if (!hasAccess) {
    return <div>Please subscribe to access this feature</div>;
  }

  return <div>Your protected content</div>;
}
```

### Displaying Subscription Status

Use the `SubscriptionStatus` component to show current subscription info:

```tsx
import { SubscriptionStatus } from '@/components/SubscriptionStatus';

function Dashboard() {
  return (
    <div>
      <SubscriptionStatus showDetails={true} />
      {/* Other dashboard content */}
    </div>
  );
}
```

## Key Features

### 1. Automatic Trial Management
- New users get 3-day trial automatically on signup
- Trial status checked on every login and during active sessions
- Automatic expiration handling

### 2. Subscription Blocking
- Modal popup blocks usage when trial/subscription expires
- Clear messaging about subscription requirements
- Direct upgrade flow to Plus Plan

### 3. Payment Integration
- Seamless integration with Dodo Payments
- Automatic subscription activation on successful payment
- Real-time status updates via webhooks

### 4. User Experience
- Trial warning when approaching expiration
- Subscription status dashboard
- Easy upgrade/renewal process

## Database Schema

### user_profiles
- Extends auth.users with subscription data
- Tracks trial and subscription dates
- Stores Dodo Payments customer/subscription IDs

### subscription_events
- Audit trail of all subscription changes
- Useful for debugging and analytics

## Security Considerations

1. **Row Level Security (RLS)** - Enabled on all tables
2. **Service Role Access** - For webhook processing
3. **User Data Isolation** - Users can only access their own data
4. **Webhook Validation** - Verify webhook signatures in production

## Testing

### Test Trial Flow
1. Create new user account
2. Verify 3-day trial is active
3. Wait for trial to expire (or manually update database)
4. Verify blocking popup appears

### Test Subscription Flow
1. Start with expired trial user
2. Click upgrade button
3. Complete payment in Dodo Payments
4. Verify subscription activates automatically
5. Verify access is restored

## Troubleshooting

### Common Issues

1. **Subscription not activating after payment**
   - Check webhook endpoint is receiving events
   - Verify product ID mapping in WebhookHandler
   - Check Supabase logs for errors

2. **Trial not starting for new users**
   - Verify trigger function is working
   - Check user_profiles table for new entries
   - Ensure RLS policies allow user access

3. **Access checks not working**
   - Verify subscription status in database
   - Check useSubscription hook for errors
   - Ensure SubscriptionGuard is properly wrapped

### Debug Commands

```sql
-- Check user subscription status
SELECT * FROM user_profiles WHERE email = 'user@example.com';

-- Check subscription events
SELECT * FROM subscription_events WHERE user_id = 'user-uuid' ORDER BY created_at DESC;

-- Manually expire trial (for testing)
UPDATE user_profiles 
SET trial_end_date = NOW() - INTERVAL '1 day' 
WHERE email = 'user@example.com';
```

## Production Deployment

1. **Environment Variables**
   - Ensure all Dodo Payments API keys are set
   - Configure webhook URLs for production domain

2. **Database Migrations**
   - Apply all migrations to production database
   - Verify RLS policies are active

3. **Monitoring**
   - Set up alerts for webhook failures
   - Monitor subscription activation rates
   - Track trial conversion metrics

## Support

For issues with this subscription system:
1. Check the troubleshooting section above
2. Review Supabase and Dodo Payments logs
3. Contact support with specific error messages and user IDs

---

**Note:** Remember to replace all placeholder values (product IDs, URLs, etc.) with your actual production values before deploying.
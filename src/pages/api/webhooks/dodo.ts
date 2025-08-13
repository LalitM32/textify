// API endpoint to handle Dodo Payments webhooks
// This would typically be in a Next.js API route or similar backend endpoint

import { SubscriptionWebhookHandler } from '@/lib/subscription/WebhookHandler';

export default async function handler(req: any, res: any) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    console.log('Received webhook:', req.body);
    
    // Process the webhook event
    const success = await SubscriptionWebhookHandler.processWebhookEvent(req.body);
    
    if (success) {
      console.log('Webhook processed successfully');
      res.status(200).json({ received: true });
    } else {
      console.error('Failed to process webhook');
      res.status(400).json({ error: 'Failed to process webhook' });
    }
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// For testing purposes, you can also create a simple test endpoint
export async function testWebhook() {
  const testEvent = {
    type: 'payment.succeeded',
    data: {
      payment_id: 'test_payment_123',
      customer_id: 'test_customer_123',
      product_id: 'pdt_ebCV2SHf1zZrxB8IlMpHa',
      amount: 2999, // $29.99
      currency: 'USD',
      metadata: {
        email: 'test@example.com'
      }
    }
  };

  return await SubscriptionWebhookHandler.processWebhookEvent(testEvent);
}
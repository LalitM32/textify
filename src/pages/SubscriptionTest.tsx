import { useState } from 'react';
import { useSupabase } from '@/contexts/SupabaseContext';
import { useSubscription } from '@/hooks/use-subscription';
import { SubscriptionTest } from '@/components/SubscriptionTest';
import { SubscriptionStatus } from '@/components/SubscriptionStatus';
import { SubscriptionGuard } from '@/components/SubscriptionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Crown, TestTube, Database, Webhook } from 'lucide-react';
import { SubscriptionService } from '@/lib/subscription/SubscriptionService';
import { SubscriptionWebhookHandler } from '@/lib/subscription/WebhookHandler';
import { toast } from 'sonner';

export default function SubscriptionTestPage() {
  const { user } = useSupabase();
  const { refreshProfile } = useSubscription();
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [isTestingExpiration, setIsTestingExpiration] = useState(false);

  const handleTestWebhook = async () => {
    if (!user) {
      toast.error('Please sign in to test webhooks');
      return;
    }

    setIsTestingWebhook(true);
    try {
      // Simulate a successful payment webhook
      const testEvent = {
        type: 'payment.succeeded',
        data: {
          payment_id: `test_payment_${Date.now()}`,
          customer_id: `test_customer_${user.id}`,
          product_id: 'pdt_ebCV2SHf1zZrxB8IlMpHa',
          amount: 2999, // $29.99
          currency: 'USD',
          metadata: {
            email: user.email
          }
        }
      };

      const success = await SubscriptionWebhookHandler.processWebhookEvent(testEvent);
      
      if (success) {
        await refreshProfile();
        toast.success('Test webhook processed successfully! Subscription should be activated.');
      } else {
        toast.error('Failed to process test webhook');
      }
    } catch (error) {
      console.error('Test webhook error:', error);
      toast.error('Error testing webhook');
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleTestExpiration = async () => {
    if (!user) {
      toast.error('Please sign in to test expiration');
      return;
    }

    setIsTestingExpiration(true);
    try {
      // Run the expiration check function
      await SubscriptionService.checkExpiredSubscriptions();
      await refreshProfile();
      toast.success('Expiration check completed');
    } catch (error) {
      console.error('Test expiration error:', error);
      toast.error('Error testing expiration');
    } finally {
      setIsTestingExpiration(false);
    }
  };

  const handleTestCancelSubscription = async () => {
    if (!user) {
      toast.error('Please sign in to test cancellation');
      return;
    }

    try {
      // Simulate a subscription cancellation webhook
      const testEvent = {
        type: 'subscription.cancelled',
        data: {
          subscription_id: `test_sub_${Date.now()}`,
          customer_id: `test_customer_${user.id}`,
          metadata: {
            email: user.email
          }
        }
      };

      const success = await SubscriptionWebhookHandler.processWebhookEvent(testEvent);
      
      if (success) {
        await refreshProfile();
        toast.success('Test cancellation processed successfully!');
      } else {
        toast.error('Failed to process test cancellation');
      }
    } catch (error) {
      console.error('Test cancellation error:', error);
      toast.error('Error testing cancellation');
    }
  };

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto text-center">
          <Crown className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Subscription System Test</h1>
          <p className="text-muted-foreground mb-6">Please sign in to test the subscription system</p>
          <Button asChild>
            <a href="/signin">Sign In</a>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold flex items-center justify-center gap-2">
            <TestTube className="h-8 w-8 text-blue-500" />
            Subscription System Test
          </h1>
          <p className="text-muted-foreground">
            Test and verify the subscription management system
          </p>
          <Badge variant="outline" className="mt-2">
            User: {user.email}
          </Badge>
        </div>

        {/* Current Status */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SubscriptionStatus showDetails={true} />
          
          {/* Test Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Webhook className="h-5 w-5" />
                Test Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Button 
                  onClick={handleTestWebhook}
                  disabled={isTestingWebhook}
                  className="w-full"
                  variant="outline"
                >
                  {isTestingWebhook ? 'Testing...' : 'Test Payment Success Webhook'}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Simulates a successful payment and activates subscription
                </p>
              </div>

              <Separator />

              <div className="space-y-2">
                <Button 
                  onClick={handleTestExpiration}
                  disabled={isTestingExpiration}
                  className="w-full"
                  variant="outline"
                >
                  {isTestingExpiration ? 'Testing...' : 'Test Expiration Check'}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Runs the expiration check function
                </p>
              </div>

              <Separator />

              <div className="space-y-2">
                <Button 
                  onClick={handleTestCancelSubscription}
                  className="w-full"
                  variant="outline"
                >
                  Test Subscription Cancellation
                </Button>
                <p className="text-xs text-muted-foreground">
                  Simulates a subscription cancellation webhook
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Test Component */}
        <SubscriptionTest />

        {/* Protected Content Test */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Protected Content Test
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SubscriptionGuard
              fallback={
                <div className="p-4 border-2 border-dashed border-red-200 rounded-lg text-center">
                  <p className="text-red-600 font-medium">Access Denied</p>
                  <p className="text-sm text-red-500">This content is protected by subscription guard</p>
                </div>
              }
            >
              <div className="p-4 border-2 border-dashed border-green-200 rounded-lg text-center">
                <p className="text-green-600 font-medium">Access Granted! 🎉</p>
                <p className="text-sm text-green-500">You have access to this protected content</p>
              </div>
            </SubscriptionGuard>
          </CardContent>
        </Card>

        {/* Instructions */}
        <Card>
          <CardHeader>
            <CardTitle>Testing Instructions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <h4 className="font-medium">1. Test Trial Flow</h4>
              <p className="text-sm text-muted-foreground">
                New users automatically get a 3-day trial. Check the subscription status above to see your trial details.
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">2. Test Payment Success</h4>
              <p className="text-sm text-muted-foreground">
                Click "Test Payment Success Webhook" to simulate a successful payment and activate your subscription.
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">3. Test Access Control</h4>
              <p className="text-sm text-muted-foreground">
                The "Protected Content Test" section above shows whether you have access based on your subscription status.
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="font-medium">4. Test Real Payment</h4>
              <p className="text-sm text-muted-foreground">
                Use the upgrade button in the subscription blocker or go to the subscription page to test the real payment flow.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
import { useSubscription } from '@/hooks/use-subscription';
import { useSupabase } from '@/contexts/SupabaseContext';
import { SubscriptionStatus } from '@/components/SubscriptionStatus';
import { SubscriptionBlocker } from '@/components/SubscriptionBlocker';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { usePayment } from '@/hooks/use-payment';
import { Crown, Calendar, CreditCard, AlertTriangle, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import { useState } from 'react';
import { toast } from 'sonner';

// Plus Plan product ID from Dodo Payments
const PLUS_PLAN_PRODUCT_ID = 'pdt_ebCV2SHf1zZrxB8IlMpHa';

export default function Subscription() {
  const { user } = useSupabase();
  const { 
    profile, 
    hasAccess, 
    isTrialActive, 
    isSubscriptionActive, 
    trialDaysRemaining, 
    subscriptionStatus, 
    loading 
  } = useSubscription();
  const { openCheckout, isLoading: paymentLoading } = usePayment();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const handleUpgrade = async () => {
    if (!user?.email) {
      toast.error('Please sign in to upgrade your subscription');
      return;
    }

    try {
      await openCheckout({
        products: [
          {
            productId: PLUS_PLAN_PRODUCT_ID,
            quantity: 1,
          },
        ],
        redirectUrl: `${window.location.origin}/payment-success`,
        queryParams: {
          email: user.email
        }
      });
    } catch (error) {
      console.error('Error opening checkout:', error);
      toast.error('Failed to open payment checkout. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-gray-200 rounded w-1/3"></div>
            <div className="h-64 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto text-center">
          <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Unable to Load Subscription</h1>
          <p className="text-muted-foreground">Please try refreshing the page or contact support.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold flex items-center justify-center gap-2">
            <Crown className="h-8 w-8 text-yellow-500" />
            Subscription Management
          </h1>
          <p className="text-muted-foreground">
            Manage your subscription and billing preferences
          </p>
        </div>

        {/* Current Status */}
        <SubscriptionStatus showDetails={true} />

        {/* Trial Information */}
        {isTrialActive && (
          <Card className="border-blue-200 bg-blue-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-blue-800">
                <Calendar className="h-5 w-5" />
                Free Trial Active
              </CardTitle>
              <CardDescription className="text-blue-700">
                You're currently on a 3-day free trial with full access to all features.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-800">Days Remaining:</span>
                <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                  {trialDaysRemaining} day{trialDaysRemaining === 1 ? '' : 's'}
                </Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-800">Trial Ends:</span>
                <span className="text-sm text-blue-700">
                  {format(new Date(profile.trial_end_date), 'MMM d, yyyy')}
                </span>
              </div>

              <Separator />

              <div className="space-y-2">
                <p className="text-sm text-blue-700">
                  Upgrade to Plus Plan to continue using all features after your trial ends.
                </p>
                <Button 
                  onClick={handleUpgrade}
                  disabled={paymentLoading}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                >
                  {paymentLoading ? 'Processing...' : 'Upgrade to Plus Plan'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Active Subscription */}
        {isSubscriptionActive && (
          <Card className="border-green-200 bg-green-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-800">
                <CheckCircle className="h-5 w-5" />
                Plus Plan Active
              </CardTitle>
              <CardDescription className="text-green-700">
                You have full access to all premium features.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {profile.subscription_start_date && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-green-800">Started:</span>
                  <span className="text-sm text-green-700">
                    {format(new Date(profile.subscription_start_date), 'MMM d, yyyy')}
                  </span>
                </div>
              )}
              
              {profile.subscription_end_date && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-green-800">Next Billing:</span>
                  <span className="text-sm text-green-700">
                    {format(new Date(profile.subscription_end_date), 'MMM d, yyyy')}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Expired/Canceled Subscription */}
        {(subscriptionStatus === 'expired' || subscriptionStatus === 'canceled') && (
          <Card className="border-red-200 bg-red-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-800">
                <AlertTriangle className="h-5 w-5" />
                Subscription {subscriptionStatus === 'expired' ? 'Expired' : 'Canceled'}
              </CardTitle>
              <CardDescription className="text-red-700">
                {subscriptionStatus === 'expired' 
                  ? 'Your subscription has expired. Renew to continue using premium features.'
                  : 'Your subscription has been canceled. You can reactivate it anytime.'
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button 
                onClick={handleUpgrade}
                disabled={paymentLoading}
                className="w-full bg-red-600 hover:bg-red-700"
              >
                {paymentLoading ? 'Processing...' : 'Reactivate Subscription'}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Features Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Plus Plan Features
            </CardTitle>
            <CardDescription>
              Everything included in your subscription
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              {[
                'Unlimited image processing',
                'Advanced editing tools',
                'Priority support',
                'No watermarks',
                'High-resolution exports',
                'Batch processing',
                'API access'
              ].map((feature, index) => (
                <div key={index} className="flex items-center gap-3">
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  <span className="text-sm">{feature}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Billing Information */}
        <Card>
          <CardHeader>
            <CardTitle>Billing Information</CardTitle>
            <CardDescription>
              Manage your billing details and payment methods
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              <p>Email: {profile.email}</p>
              {profile.dodo_customer_id && (
                <p>Customer ID: {profile.dodo_customer_id}</p>
              )}
            </div>
            
            <Separator />
            
            <div className="text-sm text-muted-foreground">
              <p>For billing inquiries or to update payment methods, please contact our support team.</p>
              <a 
                href="mailto:support@example.com" 
                className="text-primary hover:underline"
              >
                support@example.com
              </a>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upgrade Modal for expired/canceled users */}
      <SubscriptionBlocker
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        reason={subscriptionStatus === 'expired' ? 'subscription_expired' : 'trial_expired'}
      />
    </div>
  );
}
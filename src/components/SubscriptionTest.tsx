import { useSubscription } from '@/hooks/use-subscription';
import { useSupabase } from '@/contexts/SupabaseContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, User, Calendar, Crown } from 'lucide-react';
import { SubscriptionService } from '@/lib/subscription/SubscriptionService';
import { toast } from 'sonner';

export const SubscriptionTest = () => {
  const { user } = useSupabase();
  const { 
    profile, 
    hasAccess, 
    isTrialActive, 
    isSubscriptionActive, 
    trialDaysRemaining, 
    subscriptionStatus, 
    loading, 
    refreshProfile 
  } = useSubscription();

  const handleTestExpiration = async () => {
    if (!user) return;
    
    try {
      // This would normally be done by the database function
      // For testing, we can manually check expired subscriptions
      await SubscriptionService.checkExpiredSubscriptions();
      await refreshProfile();
      toast.success('Expiration check completed');
    } catch (error) {
      toast.error('Error checking expiration');
      console.error(error);
    }
  };

  const handleActivateSubscription = async () => {
    if (!user) return;
    
    try {
      const success = await SubscriptionService.activateSubscription(
        user.id,
        'plus',
        'test_customer_id',
        'test_subscription_id'
      );
      
      if (success) {
        await refreshProfile();
        toast.success('Test subscription activated');
      } else {
        toast.error('Failed to activate subscription');
      }
    } catch (error) {
      toast.error('Error activating subscription');
      console.error(error);
    }
  };

  if (!user) {
    return (
      <Card className="max-w-md mx-auto">
        <CardContent className="pt-6 text-center">
          <p className="text-muted-foreground">Please sign in to test subscription features</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Crown className="h-5 w-5 text-yellow-500" />
          Subscription System Test
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* User Info */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <User className="h-4 w-4" />
            <span className="font-medium">User:</span>
            <span>{user.email}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">User ID:</span>
            <span className="font-mono text-xs">{user.id}</span>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin" />
            Loading subscription data...
          </div>
        )}

        {/* Profile Data */}
        {profile && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium">Status:</span>
                <Badge variant="outline" className="ml-2">
                  {subscriptionStatus}
                </Badge>
              </div>
              <div>
                <span className="font-medium">Has Access:</span>
                <Badge variant={hasAccess ? "default" : "destructive"} className="ml-2">
                  {hasAccess ? 'Yes' : 'No'}
                </Badge>
              </div>
              <div>
                <span className="font-medium">Trial Active:</span>
                <Badge variant={isTrialActive ? "default" : "secondary"} className="ml-2">
                  {isTrialActive ? 'Yes' : 'No'}
                </Badge>
              </div>
              <div>
                <span className="font-medium">Subscription Active:</span>
                <Badge variant={isSubscriptionActive ? "default" : "secondary"} className="ml-2">
                  {isSubscriptionActive ? 'Yes' : 'No'}
                </Badge>
              </div>
            </div>

            {isTrialActive && (
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4" />
                <span className="font-medium">Trial Days Remaining:</span>
                <Badge variant="outline">{trialDaysRemaining}</Badge>
              </div>
            )}

            <div className="space-y-2 text-xs text-muted-foreground">
              <div>Trial Start: {new Date(profile.trial_start_date).toLocaleString()}</div>
              <div>Trial End: {new Date(profile.trial_end_date).toLocaleString()}</div>
              {profile.subscription_start_date && (
                <div>Subscription Start: {new Date(profile.subscription_start_date).toLocaleString()}</div>
              )}
              {profile.subscription_end_date && (
                <div>Subscription End: {new Date(profile.subscription_end_date).toLocaleString()}</div>
              )}
            </div>
          </div>
        )}

        {/* Test Actions */}
        <div className="flex flex-wrap gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={refreshProfile}
            disabled={loading}
          >
            <RefreshCw className="h-3 w-3 mr-1" />
            Refresh
          </Button>
          
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleTestExpiration}
            disabled={loading}
          >
            Check Expiration
          </Button>
          
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleActivateSubscription}
            disabled={loading}
          >
            Test Activate
          </Button>
        </div>

        {/* Raw Profile Data */}
        {profile && (
          <details className="text-xs">
            <summary className="cursor-pointer font-medium mb-2">Raw Profile Data</summary>
            <pre className="bg-gray-100 p-2 rounded overflow-auto">
              {JSON.stringify(profile, null, 2)}
            </pre>
          </details>
        )}
      </CardContent>
    </Card>
  );
};
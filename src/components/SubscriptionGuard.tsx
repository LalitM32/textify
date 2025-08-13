import { useEffect, useState } from 'react';
import { useSubscription } from '@/hooks/use-subscription';
import { SubscriptionBlocker } from './SubscriptionBlocker';
import { Card, CardContent } from '@/components/ui/card';
import { Clock, Crown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface SubscriptionGuardProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const SubscriptionGuard = ({ children, fallback }: SubscriptionGuardProps) => {
  const { 
    hasAccess, 
    isTrialActive, 
    trialDaysRemaining, 
    subscriptionStatus, 
    loading, 
    error 
  } = useSubscription();
  
  const [showBlocker, setShowBlocker] = useState(false);
  const [blockerReason, setBlockerReason] = useState<'trial_expired' | 'subscription_expired'>('trial_expired');

  useEffect(() => {
    if (loading) return;

    if (!hasAccess) {
      if (subscriptionStatus === 'expired') {
        // Determine if it was a trial or subscription that expired
        setBlockerReason('trial_expired'); // Default to trial expired
        setShowBlocker(true);
      } else if (subscriptionStatus === 'canceled') {
        setBlockerReason('subscription_expired');
        setShowBlocker(true);
      }
    } else {
      setShowBlocker(false);
    }
  }, [hasAccess, subscriptionStatus, loading]);

  // Show loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <div className="text-center space-y-2">
          <Clock className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
          <p className="text-muted-foreground">Loading subscription status...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <Card className="max-w-md mx-auto mt-8">
        <CardContent className="pt-6 text-center">
          <p className="text-destructive mb-4">Error loading subscription status</p>
          <p className="text-sm text-muted-foreground">{error}</p>
        </CardContent>
      </Card>
    );
  }

  // Show trial warning when trial is active but running low
  const showTrialWarning = isTrialActive && trialDaysRemaining <= 1;

  return (
    <>
      {/* Trial Warning Banner */}
      {showTrialWarning && (
        <Card className="mb-4 border-yellow-200 bg-yellow-50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <Crown className="h-5 w-5 text-yellow-600" />
              <div className="flex-1">
                <p className="text-sm font-medium text-yellow-800">
                  Trial ending soon!
                </p>
                <p className="text-xs text-yellow-700">
                  {trialDaysRemaining === 0 
                    ? 'Your trial expires today' 
                    : `${trialDaysRemaining} day${trialDaysRemaining === 1 ? '' : 's'} remaining`
                  }
                </p>
              </div>
              <Badge variant="outline" className="border-yellow-300 text-yellow-700">
                Trial
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Content or Fallback */}
      {hasAccess ? children : (fallback || null)}

      {/* Subscription Blocker Modal */}
      <SubscriptionBlocker
        isOpen={showBlocker}
        reason={blockerReason}
        onClose={() => setShowBlocker(false)}
      />
    </>
  );
};
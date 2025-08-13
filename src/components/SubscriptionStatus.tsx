import { useSubscription } from '@/hooks/use-subscription';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, Crown, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

interface SubscriptionStatusProps {
  showDetails?: boolean;
  className?: string;
}

export const SubscriptionStatus = ({ showDetails = true, className }: SubscriptionStatusProps) => {
  const { 
    profile, 
    isTrialActive, 
    isSubscriptionActive, 
    trialDaysRemaining, 
    subscriptionStatus, 
    loading, 
    refreshProfile 
  } = useSubscription();

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span className="text-sm text-muted-foreground">Loading...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!profile) {
    return null;
  }

  const getStatusIcon = () => {
    switch (subscriptionStatus) {
      case 'trial':
        return <Clock className="h-4 w-4 text-blue-500" />;
      case 'active':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'expired':
      case 'canceled':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusBadge = () => {
    switch (subscriptionStatus) {
      case 'trial':
        return (
          <Badge variant="secondary" className="bg-blue-100 text-blue-800">
            Free Trial
          </Badge>
        );
      case 'active':
        return (
          <Badge variant="secondary" className="bg-green-100 text-green-800">
            Plus Plan
          </Badge>
        );
      case 'expired':
        return (
          <Badge variant="destructive">
            Expired
          </Badge>
        );
      case 'canceled':
        return (
          <Badge variant="destructive">
            Canceled
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            Unknown
          </Badge>
        );
    }
  };

  const getStatusMessage = () => {
    if (isTrialActive) {
      return `${trialDaysRemaining} day${trialDaysRemaining === 1 ? '' : 's'} remaining`;
    }
    
    if (isSubscriptionActive && profile.subscription_end_date) {
      const endDate = new Date(profile.subscription_end_date);
      const now = new Date();
      const diffTime = endDate.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays > 0) {
        return `${diffDays} day${diffDays === 1 ? '' : 's'} remaining`;
      }
    }
    
    switch (subscriptionStatus) {
      case 'expired':
        return 'Subscription has expired';
      case 'canceled':
        return 'Subscription was canceled';
      default:
        return 'Status unknown';
    }
  };

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            Subscription Status
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={refreshProfile}
            className="h-8 w-8 p-0"
          >
            <RefreshCw className="h-3 w-3" />
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          {getStatusBadge()}
          {profile.subscription_plan && (
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Crown className="h-3 w-3" />
              {profile.subscription_plan.charAt(0).toUpperCase() + profile.subscription_plan.slice(1)}
            </div>
          )}
        </div>
        
        <p className="text-sm text-muted-foreground">
          {getStatusMessage()}
        </p>

        {showDetails && (
          <div className="space-y-2 pt-2 border-t">
            {profile.trial_start_date && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Trial started:</span>
                <span>{format(new Date(profile.trial_start_date), 'MMM d, yyyy')}</span>
              </div>
            )}
            
            {profile.subscription_start_date && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Subscription started:</span>
                <span>{format(new Date(profile.subscription_start_date), 'MMM d, yyyy')}</span>
              </div>
            )}
            
            {(isTrialActive ? profile.trial_end_date : profile.subscription_end_date) && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Expires:</span>
                <span>
                  {format(
                    new Date(isTrialActive ? profile.trial_end_date : profile.subscription_end_date!), 
                    'MMM d, yyyy'
                  )}
                </span>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
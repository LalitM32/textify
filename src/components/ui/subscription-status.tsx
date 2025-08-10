import React from 'react';
import { Crown, Calendar, AlertCircle, CheckCircle, XCircle, Clock } from 'lucide-react';
import { useSubscription } from '@/hooks/use-subscription';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { Subscription } from '@/lib/payments/types';

interface SubscriptionStatusProps {
  className?: string;
  showDetails?: boolean;
  compact?: boolean;
}

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'active':
    case 'trialing':
      return <CheckCircle size={16} className="text-green-500" />;
    case 'past_due':
      return <AlertCircle size={16} className="text-yellow-500" />;
    case 'canceled':
    case 'unpaid':
      return <XCircle size={16} className="text-red-500" />;
    default:
      return <Clock size={16} className="text-gray-500" />;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'past_due':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'canceled':
    case 'unpaid':
      return 'bg-red-100 text-red-800 border-red-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const formatDate = (date: Date) => {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(date);
};

const getProductName = (productId: string) => {
  switch (productId) {
    case 'plus_subscription_monthly':
      return 'Plus Monthly';
    case 'plus_subscription_yearly':
      return 'Plus Yearly';
    default:
      return 'Premium Plan';
  }
};

export const SubscriptionStatus: React.FC<SubscriptionStatusProps> = ({
  className,
  showDetails = true,
  compact = false
}) => {
  const { 
    activeSubscription, 
    subscriptions, 
    isLoading, 
    error,
    cancelSubscription,
    isCanceling 
  } = useSubscription();

  if (isLoading) {
    return (
      <div className={cn("flex items-center gap-2 p-3 bg-gray-50 rounded-lg", className)}>
        <div className="w-4 h-4 bg-gray-300 rounded-full animate-pulse" />
        <div className="h-4 bg-gray-300 rounded animate-pulse flex-1" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={cn("flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg", className)}>
        <AlertCircle size={16} className="text-red-500" />
        <span className="text-sm text-red-700">Failed to load subscription</span>
      </div>
    );
  }

  if (!activeSubscription) {
    return (
      <div className={cn("flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg", className)}>
        <Crown size={16} className="text-blue-500" />
        <span className="text-sm text-blue-700">No active subscription</span>
      </div>
    );
  }

  const handleCancelSubscription = async () => {
    if (activeSubscription && window.confirm('Are you sure you want to cancel your subscription?')) {
      try {
        await cancelSubscription(activeSubscription.id);
      } catch (err) {
        console.error('Failed to cancel subscription:', err);
      }
    }
  };

  if (compact) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <Crown size={14} className="text-yellow-500" />
        <Badge variant="secondary" className={getStatusColor(activeSubscription.status)}>
          {getProductName(activeSubscription.productId)}
        </Badge>
      </div>
    );
  }

  return (
    <div className={cn("bg-white border border-gray-200 rounded-lg p-4 space-y-3", className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Crown size={18} className="text-yellow-500" />
          <h3 className="font-semibold text-gray-900">
            {getProductName(activeSubscription.productId)}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {getStatusIcon(activeSubscription.status)}
          <Badge className={getStatusColor(activeSubscription.status)}>
            {activeSubscription.status.charAt(0).toUpperCase() + activeSubscription.status.slice(1)}
          </Badge>
        </div>
      </div>

      {showDetails && (
        <>
          {/* Subscription Details */}
          <div className="space-y-2 text-sm text-gray-600">
            <div className="flex items-center justify-between">
              <span>Current period:</span>
              <span className="font-medium">
                {formatDate(activeSubscription.currentPeriodStart)} - {formatDate(activeSubscription.currentPeriodEnd)}
              </span>
            </div>
            
            {activeSubscription.cancelAtPeriodEnd && (
              <div className="flex items-center gap-2 p-2 bg-yellow-50 border border-yellow-200 rounded">
                <AlertCircle size={14} className="text-yellow-600" />
                <span className="text-yellow-700 text-xs">
                  Subscription will cancel on {formatDate(activeSubscription.currentPeriodEnd)}
                </span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2 border-t border-gray-100">
            {!activeSubscription.cancelAtPeriodEnd && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleCancelSubscription}
                disabled={isCanceling}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                {isCanceling ? 'Canceling...' : 'Cancel Subscription'}
              </Button>
            )}
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                // This could open a billing portal or subscription management page
                window.open('mailto:support@example.com?subject=Subscription Management', '_blank');
              }}
            >
              Manage Billing
            </Button>
          </div>
        </>
      )}
    </div>
  );
};
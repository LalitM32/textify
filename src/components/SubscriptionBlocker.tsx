import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Clock, Crown } from 'lucide-react';
import { usePayment } from '@/hooks/use-payment';
import { useSubscription } from '@/hooks/use-subscription';
import { toast } from 'sonner';

interface SubscriptionBlockerProps {
  isOpen: boolean;
  onClose?: () => void;
  reason: 'trial_expired' | 'subscription_expired';
}

// Plus Plan product ID from Dodo Payments
const PLUS_PLAN_PRODUCT_ID = 'pdt_ebCV2SHf1zZrxB8IlMpHa';

export const SubscriptionBlocker = ({ isOpen, onClose, reason }: SubscriptionBlockerProps) => {
  const { openCheckout, isLoading: paymentLoading } = usePayment();
  const { refreshProfile } = useSubscription();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubscribe = async () => {
    try {
      setIsProcessing(true);
      
      await openCheckout({
        products: [
          {
            productId: PLUS_PLAN_PRODUCT_ID,
            quantity: 1,
          },
        ],
        redirectUrl: `${window.location.origin}/payment-success`,
        queryParams: {
          // Add user email if available
          email: "customer@example.com" // TODO: Get from user context
        }
      });
    } catch (error) {
      console.error('Error opening checkout:', error);
      toast.error('Failed to open payment checkout. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setIsProcessing(true);
      await refreshProfile();
      toast.success('Subscription status refreshed');
    } catch (error) {
      toast.error('Failed to refresh subscription status');
    } finally {
      setIsProcessing(false);
    }
  };

  const getTitle = () => {
    switch (reason) {
      case 'trial_expired':
        return 'Your Free Trial Has Ended';
      case 'subscription_expired':
        return 'Your Subscription Has Expired';
      default:
        return 'Subscription Required';
    }
  };

  const getMessage = () => {
    switch (reason) {
      case 'trial_expired':
        return 'Your 3-day free trial has ended. Please subscribe to the Plus Plan to continue using the software.';
      case 'subscription_expired':
        return 'Your Plus Plan subscription has expired. Please renew your subscription to continue using the software.';
      default:
        return 'Please subscribe to continue using the software.';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md" hideCloseButton>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Crown className="h-6 w-6 text-yellow-500" />
            {getTitle()}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          <p className="text-muted-foreground">
            {getMessage()}
          </p>

          <Card className="border-2 border-primary/20">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Plus Plan</CardTitle>
                <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                  Recommended
                </Badge>
              </div>
              <CardDescription>
                Full access to all features
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span>Unlimited image processing</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span>Advanced editing tools</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span>Priority support</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span>No watermarks</span>
                </div>
              </div>
              
              <div className="pt-2">
                <Button 
                  onClick={handleSubscribe}
                  disabled={paymentLoading || isProcessing}
                  className="w-full"
                  size="lg"
                >
                  {paymentLoading || isProcessing ? (
                    <>
                      <Clock className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    'Subscribe to Plus Plan'
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button 
              variant="outline" 
              onClick={handleRefresh}
              disabled={isProcessing}
              className="flex-1"
            >
              Refresh Status
            </Button>
            {onClose && (
              <Button 
                variant="ghost" 
                onClick={onClose}
                disabled={isProcessing}
                className="flex-1"
              >
                Close
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle, ArrowRight, Download, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSubscription } from '@/hooks/use-subscription';
import { toast } from 'sonner';

export const PaymentSuccess: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { refreshProfile } = useSubscription();
  const [paymentDetails, setPaymentDetails] = useState<{
    paymentId?: string;
    product?: string;
    source?: string;
  }>({});

  useEffect(() => {
    // Extract payment details from URL parameters
    const paymentId = searchParams.get('payment_id');
    const product = searchParams.get('product');
    const source = searchParams.get('source');

    setPaymentDetails({
      paymentId: paymentId || undefined,
      product: product || undefined,
      source: source || undefined
    });

    // Track successful payment conversion
    if (paymentId && product) {
      // Analytics tracking could be added here
      console.log('Payment successful:', { paymentId, product, source });
    }

    // Refresh subscription profile to get latest status
    const refreshSubscription = async () => {
      try {
        await refreshProfile();
        toast.success('Subscription activated successfully!');
      } catch (error) {
        console.error('Error refreshing subscription:', error);
        toast.error('Payment successful, but please refresh the page to see your updated subscription status.');
      }
    };

    // Delay refresh to allow webhook processing
    const timeoutId = setTimeout(refreshSubscription, 2000);
    return () => clearTimeout(timeoutId);
  }, [searchParams, refreshProfile]);

  const getProductName = (product?: string) => {
    switch (product) {
      case 'plus_subscription':
        return 'Plus Subscription';
      default:
        return 'Premium Plan';
    }
  };

  const getProductFeatures = (product?: string) => {
    switch (product) {
      case 'plus_subscription':
        return [
          '10x as many citations in answers',
          'Access to Perplexity Labs',
          'Unlimited file and photo uploads',
          'Extended access to Perplexity Research',
          'Extended access to Image generation',
          'One subscription for all the latest AI models',
          'Exclusive access to Pro Perks'
        ];
      default:
        return [
          'Premium features unlocked',
          'Priority support',
          'Advanced capabilities'
        ];
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-cyan-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full">
        {/* Success Animation Container */}
        <div className="text-center mb-8">
          <div className="relative inline-flex items-center justify-center w-24 h-24 mb-6">
            <div className="absolute inset-0 bg-emerald-100 rounded-full animate-ping opacity-75"></div>
            <div className="relative bg-emerald-500 rounded-full p-6 shadow-lg">
              <CheckCircle size={48} className="text-white" />
            </div>
          </div>
          
          <h1 className="text-4xl font-bold text-gray-900 mb-4 animate-in slide-in-from-bottom-4 duration-700">
            Payment Successful! 🎉
          </h1>
          
          <p className="text-xl text-gray-600 animate-in slide-in-from-bottom-4 duration-700 delay-200">
            Welcome to {getProductName(paymentDetails.product)}
          </p>
        </div>

        {/* Payment Details Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 mb-8 animate-in slide-in-from-bottom-4 duration-700 delay-300">
          <div className="flex items-center gap-3 mb-6">
            <Sparkles className="text-emerald-500" size={24} />
            <h2 className="text-2xl font-semibold text-gray-900">Your Premium Features</h2>
          </div>
          
          <div className="grid gap-4 mb-6">
            {getProductFeatures(paymentDetails.product).map((feature, index) => (
              <div 
                key={index}
                className="flex items-center gap-3 p-3 bg-emerald-50 rounded-lg animate-in slide-in-from-left-4 duration-500"
                style={{ animationDelay: `${600 + index * 100}ms` }}
              >
                <div className="w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <CheckCircle size={16} className="text-white" />
                </div>
                <span className="text-gray-700">{feature}</span>
              </div>
            ))}
          </div>

          {paymentDetails.paymentId && (
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-600">
                <span className="font-medium">Payment ID:</span> {paymentDetails.paymentId}
              </p>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 animate-in slide-in-from-bottom-4 duration-700 delay-500">
          <Button 
            asChild 
            size="lg" 
            className="flex-1 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-600 hover:to-cyan-600 text-white shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <Link to="/" className="flex items-center justify-center gap-2">
              Start Creating
              <ArrowRight size={20} />
            </Link>
          </Button>
          
          <Button 
            variant="outline" 
            size="lg"
            className="flex-1 border-2 border-emerald-200 hover:border-emerald-300 hover:bg-emerald-50 transition-all duration-300"
            onClick={() => {
              // This could open a receipt download or account management
              window.open('mailto:support@example.com?subject=Payment Receipt Request', '_blank');
            }}
          >
            <Download size={20} className="mr-2" />
            Get Receipt
          </Button>
        </div>

        {/* Additional Information */}
        <div className="text-center mt-8 animate-in slide-in-from-bottom-4 duration-700 delay-700">
          <p className="text-gray-500 text-sm mb-2">
            Need help? Contact our support team
          </p>
          <a 
            href="mailto:support@example.com" 
            className="text-emerald-600 hover:text-emerald-700 font-medium transition-colors duration-200"
          >
            support@example.com
          </a>
        </div>
      </div>
    </div>
  );
};
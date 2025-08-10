import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { XCircle, ArrowLeft, RefreshCw, HelpCircle, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePayment } from '@/hooks/use-payment';
import { PAYMENT_CONSTANTS } from '@/lib/payment-constants';

export const PaymentFailure: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [paymentDetails, setPaymentDetails] = useState<{
    error?: string;
    product?: string;
    source?: string;
    paymentId?: string;
  }>({});
  const [isRetrying, setIsRetrying] = useState(false);

  const { openCheckout, isLoading, error: paymentError } = usePayment();

  useEffect(() => {
    // Extract payment details from URL parameters
    const error = searchParams.get('error');
    const product = searchParams.get('product');
    const source = searchParams.get('source');
    const paymentId = searchParams.get('payment_id');

    setPaymentDetails({
      error: error || undefined,
      product: product || undefined,
      source: source || undefined,
      paymentId: paymentId || undefined
    });

    // Track failed payment for analytics
    if (error && product) {
      console.log('Payment failed:', { error, product, source, paymentId });
    }
  }, [searchParams]);

  const getErrorMessage = (error?: string) => {
    switch (error?.toLowerCase()) {
      case 'card_declined':
        return 'Your card was declined. Please try a different payment method.';
      case 'insufficient_funds':
        return 'Insufficient funds. Please check your account balance or try a different card.';
      case 'expired_card':
        return 'Your card has expired. Please use a different payment method.';
      case 'incorrect_cvc':
        return 'The security code (CVC) is incorrect. Please check and try again.';
      case 'processing_error':
        return 'There was an error processing your payment. Please try again.';
      case 'network_error':
        return 'Network connection issue. Please check your internet and try again.';
      case 'cancelled':
        return 'Payment was cancelled. You can try again when ready.';
      default:
        return 'We encountered an issue processing your payment. Please try again or contact support.';
    }
  };

  const getProductName = (product?: string) => {
    switch (product) {
      case 'plus_subscription':
        return 'Plus Subscription';
      default:
        return 'Premium Plan';
    }
  };

  const handleRetryPayment = async () => {
    if (!paymentDetails.product || isRetrying) return;

    setIsRetrying(true);
    
    try {
      await openCheckout({
        products: [{
          productId: PAYMENT_CONSTANTS.PRODUCTS.PLUS_SUBSCRIPTION.productId,
          quantity: 1,
          name: PAYMENT_CONSTANTS.PRODUCTS.PLUS_SUBSCRIPTION.name,
          price: PAYMENT_CONSTANTS.PRODUCTS.PLUS_SUBSCRIPTION.price,
          description: PAYMENT_CONSTANTS.PRODUCTS.PLUS_SUBSCRIPTION.description
        }],
        redirectUrl: `${window.location.origin}/payment-success`,
        queryParams: {
          product: paymentDetails.product,
          source: 'retry_from_failure_page'
        }
      });
    } catch (err) {
      console.error('Failed to retry payment:', err);
    } finally {
      setIsRetrying(false);
    }
  };

  const troubleshootingSteps = [
    'Check that your card details are correct',
    'Ensure your card has sufficient funds',
    'Try using a different payment method',
    'Check your internet connection',
    'Disable any ad blockers or VPN',
    'Try again in a few minutes'
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full">
        {/* Error Animation Container */}
        <div className="text-center mb-8">
          <div className="relative inline-flex items-center justify-center w-24 h-24 mb-6">
            <div className="absolute inset-0 bg-red-100 rounded-full animate-pulse opacity-75"></div>
            <div className="relative bg-red-500 rounded-full p-6 shadow-lg">
              <XCircle size={48} className="text-white" />
            </div>
          </div>
          
          <h1 className="text-4xl font-bold text-gray-900 mb-4 animate-in slide-in-from-bottom-4 duration-700">
            Payment Failed
          </h1>
          
          <p className="text-xl text-gray-600 animate-in slide-in-from-bottom-4 duration-700 delay-200">
            We couldn't process your payment for {getProductName(paymentDetails.product)}
          </p>
        </div>

        {/* Error Details Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 mb-8 animate-in slide-in-from-bottom-4 duration-700 delay-300">
          <div className="flex items-center gap-3 mb-6">
            <XCircle className="text-red-500" size={24} />
            <h2 className="text-2xl font-semibold text-gray-900">What happened?</h2>
          </div>
          
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-800 font-medium">
              {getErrorMessage(paymentDetails.error)}
            </p>
          </div>

          {paymentDetails.paymentId && (
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-600">
                <span className="font-medium">Payment ID:</span> {paymentDetails.paymentId}
              </p>
            </div>
          )}

          {/* Troubleshooting Steps */}
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-4">
              <HelpCircle className="text-blue-500" size={20} />
              <h3 className="text-lg font-semibold text-gray-900">Troubleshooting Steps</h3>
            </div>
            
            <div className="grid gap-3">
              {troubleshootingSteps.map((step, index) => (
                <div 
                  key={index}
                  className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg animate-in slide-in-from-left-4 duration-500"
                  style={{ animationDelay: `${600 + index * 100}ms` }}
                >
                  <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0 text-white text-sm font-bold">
                    {index + 1}
                  </div>
                  <span className="text-gray-700">{step}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 animate-in slide-in-from-bottom-4 duration-700 delay-500">
          <Button 
            onClick={handleRetryPayment}
            disabled={isRetrying || isLoading}
            size="lg" 
            className="flex-1 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-600 hover:to-cyan-600 text-white shadow-lg hover:shadow-xl transition-all duration-300"
          >
            {isRetrying || isLoading ? (
              <>
                <RefreshCw size={20} className="mr-2 animate-spin" />
                Retrying...
              </>
            ) : (
              <>
                <RefreshCw size={20} className="mr-2" />
                Try Again
              </>
            )}
          </Button>
          
          <Button 
            asChild
            variant="outline" 
            size="lg"
            className="flex-1 border-2 border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-all duration-300"
          >
            <Link to="/" className="flex items-center justify-center gap-2">
              <ArrowLeft size={20} />
              Back to App
            </Link>
          </Button>
        </div>

        {/* Support Information */}
        <div className="text-center mt-8 animate-in slide-in-from-bottom-4 duration-700 delay-700">
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center justify-center gap-2 mb-3">
              <Mail className="text-gray-500" size={20} />
              <h3 className="text-lg font-semibold text-gray-900">Need Help?</h3>
            </div>
            
            <p className="text-gray-600 mb-4">
              If you continue to experience issues, our support team is here to help.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a 
                href="mailto:support@example.com?subject=Payment Issue - Need Help"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors duration-200"
              >
                <Mail size={16} />
                Email Support
              </a>
              
              <a 
                href="https://help.example.com/payment-issues"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors duration-200"
              >
                <HelpCircle size={16} />
                Help Center
              </a>
            </div>
          </div>
        </div>

        {/* Display payment error if any */}
        {paymentError && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800 text-sm">
              <span className="font-medium">Error:</span> {paymentError}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
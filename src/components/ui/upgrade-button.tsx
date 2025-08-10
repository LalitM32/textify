import React, { useState } from 'react';
import { UpgradeModal } from './upgrade-modal';
import { toast } from 'sonner';
import { usePayment } from '@/hooks/use-payment';
import { usePaymentNotifications } from '@/hooks/use-payment-notifications';
import { PAYMENT_CONSTANTS } from '@/lib/payment-constants';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

interface UpgradeButtonProps {
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  customerEmail?: string;
  customerName?: string;
}

export const UpgradeButton: React.FC<UpgradeButtonProps> = ({ 
  onClick, 
  className = '',
  disabled = false,
  customerEmail,
  customerName
}) => {
  const [isPressed, setIsPressed] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const { 
    openCheckout, 
    isLoading, 
    error, 
    clearError, 
    isInitialized,
    lastPaymentEvent,
    isOpen: isCheckoutOpen
  } = usePayment();

  // Enhanced payment notifications
  const {
    showPaymentSuccess,
    showPaymentError
  } = usePaymentNotifications(lastPaymentEvent, error, isLoading, {
    showProcessing: true,
    showSuccess: true,
    showError: true,
    showCancelled: true
  });

  const handleClick = async () => {
    if (disabled || isLoading) return;

    setIsPressed(true);
    setTimeout(() => {
      setIsPressed(false);
    }, 200);
    
    if (onClick) {
      onClick();
      return;
    }

    // Clear any previous errors
    if (error) {
      clearError();
    }

    try {
      // Check if payment service is initialized
      if (!isInitialized) {
        toast.error('Payment system not ready', {
          description: 'Please try again in a moment.',
          duration: 4000,
        });
        return;
      }

      // Open checkout with Plus subscription
      await openCheckout({
        products: [{
          productId: PAYMENT_CONSTANTS.PRODUCTS.PLUS_SUBSCRIPTION.productId,
          quantity: 1,
          name: PAYMENT_CONSTANTS.PRODUCTS.PLUS_SUBSCRIPTION.name,
          price: PAYMENT_CONSTANTS.PRODUCTS.PLUS_SUBSCRIPTION.price,
          description: PAYMENT_CONSTANTS.PRODUCTS.PLUS_SUBSCRIPTION.description
        }],
        customerEmail,
        redirectUrl: `${window.location.origin}/payment-success`,
        queryParams: {
          product: 'plus_subscription',
          source: 'upgrade_button'
        }
      });

      // Show loading toast
      toast.loading('Opening checkout...', {
        description: 'Redirecting you to secure payment.',
        duration: 3000,
      });

    } catch (err) {
      console.error('Failed to open checkout:', err);
      toast.error('Failed to open checkout', {
        description: 'Please try again or contact support if the issue persists.',
        duration: 5000,
      });
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  // Show error toast when error changes
  React.useEffect(() => {
    if (error) {
      toast.error('Payment Error', {
        description: error,
        duration: 5000,
      });
    }
  }, [error]);

  const isButtonDisabled = disabled || isLoading || !isInitialized;

  // Determine button state and content
  const getButtonContent = () => {
    if (isLoading) {
      return (
        <>
          <Loader2 size={16} className="animate-spin mr-2" />
          <span className="button-text">Opening Checkout...</span>
        </>
      );
    }

    if (isCheckoutOpen) {
      return (
        <>
          <CheckCircle size={16} className="mr-2 text-green-500" />
          <span className="button-text">Checkout Open</span>
        </>
      );
    }

    if (error && !isInitialized) {
      return (
        <>
          <XCircle size={16} className="mr-2 text-red-500" />
          <span className="button-text">Payment Unavailable</span>
        </>
      );
    }

    return <span className="button-text">Upgrade to Plus</span>;
  };

  return (
    <>
      <div className={`upgrade-button-container ${className}`}>
        <button
          className={`upgrade-button ${isPressed ? 'pressed' : ''} ${isButtonDisabled ? 'disabled' : ''} ${isLoading ? 'loading' : ''} ${isCheckoutOpen ? 'checkout-open' : ''} ${error && !isInitialized ? 'error' : ''}`}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          type="button"
          disabled={isButtonDisabled}
          title={
            error && !isInitialized 
              ? 'Payment system unavailable' 
              : isCheckoutOpen 
                ? 'Checkout is currently open'
                : 'Upgrade to Plus subscription'
          }
        >
          {getButtonContent()}
        </button>
      
      <style jsx>{`
        .upgrade-button-container {
          width: 100%;
          margin-top: 16px;
        }

        .upgrade-button {
          width: 100%;
          padding: 12px;
          background: #ffffff;
          border: 1px solid #e5e5e5;
          border-radius: 8px;
          color: #1a1a1a;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          outline: none;
          position: relative;
          overflow: hidden;
          touch-action: manipulation;
          font-family: 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .upgrade-button::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
          transition: left 0.5s ease;
        }

        .upgrade-button:hover {
          background: #f5f5f5;
          border-color: #d4d4d4;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        }

        .upgrade-button:hover::before {
          left: 100%;
        }

        .upgrade-button:active {
          background: #e5e5e5;
          transform: translateY(-1px);
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
        }

        .upgrade-button:focus-visible {
          outline: 2px solid #20B2AA;
          outline-offset: 2px;
        }

        .upgrade-button.disabled {
          opacity: 0.6;
          cursor: not-allowed;
          pointer-events: none;
        }

        .upgrade-button.loading {
          background: #f0f0f0;
          cursor: wait;
        }

        .upgrade-button.loading:hover {
          background: #f0f0f0;
          transform: none;
          box-shadow: none;
        }

        .upgrade-button.checkout-open {
          background: #f0f9ff;
          border-color: #0ea5e9;
          color: #0369a1;
        }

        .upgrade-button.checkout-open:hover {
          background: #e0f2fe;
          border-color: #0284c7;
        }

        .upgrade-button.error {
          background: #fef2f2;
          border-color: #fca5a5;
          color: #dc2626;
        }

        .upgrade-button.error:hover {
          background: #fee2e2;
          border-color: #f87171;
        }

        @keyframes buttonPress {
          0% { transform: scale(1); }
          50% { transform: scale(0.98); }
          100% { transform: scale(1); }
        }

        .upgrade-button.pressed {
          animation: buttonPress 0.2s ease-out;
        }

        .button-text {
          white-space: nowrap;
        }

        /* Responsive adjustments to match sidebar patterns */
        @media (max-width: 1023px) {
          .upgrade-button {
            padding: 14px;
            font-size: 16px;
            min-height: 48px;
          }
        }

        @media (max-width: 767px) {
          .upgrade-button {
            padding: 16px;
            font-size: 16px;
            min-height: 52px;
            border-radius: 10px;
          }
        }

        @media (max-width: 479px) {
          .upgrade-button {
            padding: 14px;
            font-size: 15px;
            min-height: 48px;
          }
        }
      `}</style>
      </div>
      
      <UpgradeModal isOpen={isModalOpen} onClose={handleCloseModal} />
    </>
  );
};
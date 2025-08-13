import React, { useState } from 'react';
import { UpgradeModal } from './upgrade-modal';
import { toast } from 'sonner';
import { usePayment } from '@/hooks/use-payment';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

interface UpgradeButtonProps {
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  customerEmail?: string;
  customerName?: string;
}

const LIVE_PIXORA_PRODUCT_ID = 'pdt_ebCV2SHf1zZrxB8IlMpHa';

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
    isOpen: isCheckoutOpen
  } = usePayment();
  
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

    if (error) {
      clearError();
    }

    try {
      if (!isInitialized) {
        toast.error('Payment system not ready', {
          description: 'Please try again in a moment.',
          duration: 4000,
        });
        return;
      }

      console.log(`Attempting checkout for Product ID: ${LIVE_PIXORA_PRODUCT_ID}`);

      // Construct a full, absolute URL for the redirect using window.location.origin.
      const successUrl = `${window.location.origin}/payment-success`;
      console.log(`Using redirect URL: ${successUrl}`);

      const checkoutOptions = {
        products: [{
          productId: LIVE_PIXORA_PRODUCT_ID,
          quantity: 1,
        }],
        redirectUrl: successUrl, // Use the full, absolute URL
        queryParams: {
          productName: 'Pixora Plan',
          source: 'upgrade_button',
          // Conditionally add the email to the query parameters only if it exists
          ...(customerEmail && { email: customerEmail }),
        }
      };

      await openCheckout(checkoutOptions);
      
    } catch (err) {
      console.error('Failed to open checkout:', err);
      // The usePayment hook should already be showing a toast for the error.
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

  // Handle double-click to reset stuck state
  const handleDoubleClick = () => {
    if (isLoading && !isCheckoutOpen) {
      console.log('Double-click detected - clearing stuck loading state');
      clearError();
      // This will trigger a re-render and should reset the state
    }
  };

  const isButtonDisabled = disabled || isLoading || !isInitialized;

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
    return <span className="button-text">Upgrade to Pixora</span>;
  };

  return (
    <>
      <div className={`upgrade-button-container ${className}`}>
        <button
          className={`upgrade-button ${isPressed ? 'pressed' : ''} ${isButtonDisabled ? 'disabled' : ''} ${isLoading ? 'loading' : ''} ${isCheckoutOpen ? 'checkout-open' : ''} ${error && !isInitialized ? 'error' : ''}`}
          onClick={handleClick}
          onDoubleClick={handleDoubleClick}
          onKeyDown={handleKeyDown}
          type="button"
          disabled={isButtonDisabled}
          title={
            error && !isInitialized 
              ? 'Payment system unavailable' 
              : isCheckoutOpen 
                ? 'Checkout is currently open'
                : isLoading
                  ? 'Opening checkout... (double-click if stuck)'
                  : 'Upgrade to Pixora subscription'
          }
        >
          {getButtonContent()}
        </button>
      
      <style>{`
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
        .upgrade-button:hover {
          background: #f5f5f5;
          border-color: #d4d4d4;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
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
        .button-text {
          white-space: nowrap;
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
        .upgrade-button.checkout-open {
          background: #f0f9ff;
          border-color: #0ea5e9;
          color: #0369a1;
        }
        .upgrade-button.error {
          background: #fef2f2;
          border-color: #fca5a5;
          color: #dc2626;
        }
        @keyframes buttonPress {
          0% { transform: scale(1); }
          50% { transform: scale(0.98); }
          100% { transform: scale(1); }
        }
        .upgrade-button.pressed {
          animation: buttonPress 0.2s ease-out;
        }
      `}</style>
      </div>
      
      <UpgradeModal isOpen={isModalOpen} onClose={handleCloseModal} />
    </>
  );
};
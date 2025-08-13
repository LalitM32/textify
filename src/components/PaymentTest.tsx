// src/components/PaymentTest.tsx

import { Button } from '@/components/ui/button';
import { usePayment } from '@/hooks/use-payment';
import { toast } from 'sonner';

// --- IMPORTANT: PASTE YOUR ACTUAL LIVE PRODUCT ID HERE ---
const LIVE_PRODUCT_ID = 'pdt_...'; // Example: 'pdt_nYgdsmbwvDujGIBBlA9LE'

const PaymentTest = () => {
  const { openCheckout, isLoading, error, isInitialized } = usePayment();

  const handleTestPayment = async () => {
    if (!isInitialized) {
      toast.error('Payment service is not ready yet.');
      return;
    }

    console.log(`Attempting to open checkout with Product ID: ${LIVE_PRODUCT_ID}`);
    
    try {
      await openCheckout({
        products: [
          {
            productId: LIVE_PRODUCT_ID,
            quantity: 1,
          },
        ],
        // Optional: Add a redirect URL for a better user experience
        redirectUrl: `${window.location.origin}/payment-success`,
        // Optional: Add customer details
        queryParams: {
            email: "customer@example.com"
        }
      });
    } catch (e) {
      // The usePayment hook already shows a toast, but we can log here too.
      console.error("handleTestPayment caught an error:", e);
    }
  };

  return (
    <div className="p-4 m-4 border rounded-lg bg-gray-800 text-white">
      <h3 className="font-bold text-lg mb-2">Payment Test Component</h3>
      <p className="text-sm mb-4">
        Click this button to test the Dodo Payments checkout flow.
        Status: {isInitialized ? 'Ready' : 'Initializing...'}
      </p>
      <Button onClick={handleTestPayment} disabled={isLoading || !isInitialized}>
        {isLoading ? 'Processing...' : 'Trigger Live Payment'}
      </Button>
      {error && <p className="text-red-500 mt-2">Error: {error}</p>}
    </div>
  );
};

export default PaymentTest;
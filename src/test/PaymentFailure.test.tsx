import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { PaymentFailure } from '@/pages/PaymentFailure';

// Mock the search params
let mockSearchParams = new URLSearchParams();
const mockSetSearchParams = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useSearchParams: () => [mockSearchParams, mockSetSearchParams],
  };
});

// Mock the usePayment hook
const mockOpenCheckout = vi.fn();
const mockUsePayment = {
  openCheckout: mockOpenCheckout,
  isLoading: false,
  error: null,
};

vi.mock('@/hooks/use-payment', () => ({
  usePayment: () => mockUsePayment,
}));

// Mock payment constants
vi.mock('@/lib/payment-constants', () => ({
  PAYMENT_CONSTANTS: {
    PRODUCTS: {
      PLUS_SUBSCRIPTION: {
        productId: 'plus_subscription_monthly',
        name: 'Plus Subscription',
        price: 2000,
        description: 'Upgrade productivity and learning with additional access'
      }
    }
  }
}));

// Mock console.log to avoid noise in tests
const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

const renderPaymentFailure = () => {
  return render(
    <BrowserRouter>
      <PaymentFailure />
    </BrowserRouter>
  );
};

describe('PaymentFailure', () => {
  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
    mockOpenCheckout.mockClear();
    consoleSpy.mockClear();
    mockUsePayment.isLoading = false;
    mockUsePayment.error = null;
  });

  it('renders failure message and basic elements', () => {
    renderPaymentFailure();
    
    expect(screen.getByText('Payment Failed')).toBeInTheDocument();
    expect(screen.getByText(/We couldn't process your payment/)).toBeInTheDocument();
    expect(screen.getByText('What happened?')).toBeInTheDocument();
    expect(screen.getByText('Try Again')).toBeInTheDocument();
    expect(screen.getByText('Back to App')).toBeInTheDocument();
  });

  it('displays default product name when no product parameter is provided', () => {
    renderPaymentFailure();
    
    expect(screen.getByText(/We couldn't process your payment for Premium Plan/)).toBeInTheDocument();
  });

  it('displays Plus Subscription name when product parameter is plus_subscription', () => {
    mockSearchParams.set('product', 'plus_subscription');
    
    renderPaymentFailure();
    
    expect(screen.getByText(/We couldn't process your payment for Plus Subscription/)).toBeInTheDocument();
  });

  describe('Error Messages', () => {
    it('displays card declined error message', () => {
      mockSearchParams.set('error', 'card_declined');
      
      renderPaymentFailure();
      
      expect(screen.getByText('Your card was declined. Please try a different payment method.')).toBeInTheDocument();
    });

    it('displays insufficient funds error message', () => {
      mockSearchParams.set('error', 'insufficient_funds');
      
      renderPaymentFailure();
      
      expect(screen.getByText('Insufficient funds. Please check your account balance or try a different card.')).toBeInTheDocument();
    });

    it('displays expired card error message', () => {
      mockSearchParams.set('error', 'expired_card');
      
      renderPaymentFailure();
      
      expect(screen.getByText('Your card has expired. Please use a different payment method.')).toBeInTheDocument();
    });

    it('displays incorrect CVC error message', () => {
      mockSearchParams.set('error', 'incorrect_cvc');
      
      renderPaymentFailure();
      
      expect(screen.getByText('The security code (CVC) is incorrect. Please check and try again.')).toBeInTheDocument();
    });

    it('displays processing error message', () => {
      mockSearchParams.set('error', 'processing_error');
      
      renderPaymentFailure();
      
      expect(screen.getByText('There was an error processing your payment. Please try again.')).toBeInTheDocument();
    });

    it('displays network error message', () => {
      mockSearchParams.set('error', 'network_error');
      
      renderPaymentFailure();
      
      expect(screen.getByText('Network connection issue. Please check your internet and try again.')).toBeInTheDocument();
    });

    it('displays cancelled error message', () => {
      mockSearchParams.set('error', 'cancelled');
      
      renderPaymentFailure();
      
      expect(screen.getByText('Payment was cancelled. You can try again when ready.')).toBeInTheDocument();
    });

    it('displays default error message for unknown errors', () => {
      mockSearchParams.set('error', 'unknown_error');
      
      renderPaymentFailure();
      
      expect(screen.getByText('We encountered an issue processing your payment. Please try again or contact support.')).toBeInTheDocument();
    });

    it('displays default error message when no error parameter is provided', () => {
      renderPaymentFailure();
      
      expect(screen.getByText('We encountered an issue processing your payment. Please try again or contact support.')).toBeInTheDocument();
    });
  });

  it('displays payment ID when provided in URL parameters', () => {
    const testPaymentId = 'pay_test_123456789';
    mockSearchParams.set('payment_id', testPaymentId);
    
    renderPaymentFailure();
    
    expect(screen.getByText('Payment ID:')).toBeInTheDocument();
    expect(screen.getByText(testPaymentId)).toBeInTheDocument();
  });

  it('does not display payment ID section when not provided', () => {
    renderPaymentFailure();
    
    expect(screen.queryByText(/Payment ID:/)).not.toBeInTheDocument();
  });

  it('tracks failed payment when error and product are provided', async () => {
    const testError = 'card_declined';
    const testProduct = 'plus_subscription';
    const testSource = 'test_source';
    const testPaymentId = 'pay_test_123456789';
    
    mockSearchParams.set('error', testError);
    mockSearchParams.set('product', testProduct);
    mockSearchParams.set('source', testSource);
    mockSearchParams.set('payment_id', testPaymentId);
    
    renderPaymentFailure();
    
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Payment failed:', {
        error: testError,
        product: testProduct,
        source: testSource,
        paymentId: testPaymentId
      });
    });
  });

  it('displays all troubleshooting steps', () => {
    renderPaymentFailure();
    
    expect(screen.getByText('Troubleshooting Steps')).toBeInTheDocument();
    expect(screen.getByText('Check that your card details are correct')).toBeInTheDocument();
    expect(screen.getByText('Ensure your card has sufficient funds')).toBeInTheDocument();
    expect(screen.getByText('Try using a different payment method')).toBeInTheDocument();
    expect(screen.getByText('Check your internet connection')).toBeInTheDocument();
    expect(screen.getByText('Disable any ad blockers or VPN')).toBeInTheDocument();
    expect(screen.getByText('Try again in a few minutes')).toBeInTheDocument();
  });

  describe('Retry Payment Functionality', () => {
    it('calls openCheckout when retry button is clicked', async () => {
      mockSearchParams.set('product', 'plus_subscription');
      
      renderPaymentFailure();
      
      const retryButton = screen.getByRole('button', { name: /Try Again/ });
      fireEvent.click(retryButton);
      
      await waitFor(() => {
        expect(mockOpenCheckout).toHaveBeenCalledWith({
          products: [{
            productId: 'plus_subscription_monthly',
            quantity: 1,
            name: 'Plus Subscription',
            price: 2000,
            description: 'Upgrade productivity and learning with additional access'
          }],
          redirectUrl: `${window.location.origin}/payment-success`,
          queryParams: {
            product: 'plus_subscription',
            source: 'retry_from_failure_page'
          }
        });
      });
    });

    it('does not call openCheckout when no product is available', async () => {
      renderPaymentFailure();
      
      const retryButton = screen.getByRole('button', { name: /Try Again/ });
      fireEvent.click(retryButton);
      
      await waitFor(() => {
        expect(mockOpenCheckout).not.toHaveBeenCalled();
      });
    });

    it('shows loading state when retrying payment', async () => {
      mockSearchParams.set('product', 'plus_subscription');
      mockUsePayment.isLoading = true;
      
      renderPaymentFailure();
      
      expect(screen.getByText('Retrying...')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Retrying.../ })).toBeDisabled();
    });

    it('disables retry button when already retrying', async () => {
      mockSearchParams.set('product', 'plus_subscription');
      
      renderPaymentFailure();
      
      const retryButton = screen.getByRole('button', { name: /Try Again/ });
      fireEvent.click(retryButton);
      
      // Button should be disabled while processing
      expect(retryButton).toBeDisabled();
    });
  });

  it('renders Back to App button with correct link', () => {
    renderPaymentFailure();
    
    const backButton = screen.getByRole('link', { name: /Back to App/ });
    expect(backButton).toHaveAttribute('href', '/');
  });

  it('displays support information and contact options', () => {
    renderPaymentFailure();
    
    expect(screen.getByText('Need Help?')).toBeInTheDocument();
    expect(screen.getByText('If you continue to experience issues, our support team is here to help.')).toBeInTheDocument();
    
    const emailSupportLink = screen.getByRole('link', { name: /Email Support/ });
    expect(emailSupportLink).toHaveAttribute('href', 'mailto:support@example.com?subject=Payment Issue - Need Help');
    
    const helpCenterLink = screen.getByRole('link', { name: /Help Center/ });
    expect(helpCenterLink).toHaveAttribute('href', 'https://help.example.com/payment-issues');
    expect(helpCenterLink).toHaveAttribute('target', '_blank');
    expect(helpCenterLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('displays payment error from usePayment hook when present', () => {
    mockUsePayment.error = 'Network connection failed';
    
    renderPaymentFailure();
    
    expect(screen.getByText('Error:')).toBeInTheDocument();
    expect(screen.getByText('Network connection failed')).toBeInTheDocument();
  });

  it('does not display payment error section when no error from hook', () => {
    mockUsePayment.error = null;
    
    renderPaymentFailure();
    
    expect(screen.queryByText(/Error:/)).not.toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    renderPaymentFailure();
    
    // Check for proper heading structure
    const mainHeading = screen.getByRole('heading', { level: 1 });
    expect(mainHeading).toHaveTextContent('Payment Failed');
    
    const subHeadings = screen.getAllByRole('heading', { level: 2 });
    expect(subHeadings.some(h => h.textContent === 'What happened?')).toBe(true);
    
    const level3Headings = screen.getAllByRole('heading', { level: 3 });
    expect(level3Headings.some(h => h.textContent === 'Troubleshooting Steps')).toBe(true);
    expect(level3Headings.some(h => h.textContent === 'Need Help?')).toBe(true);
    
    // Check for proper button and link roles
    expect(screen.getByRole('button', { name: /Try Again/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to App/ })).toBeInTheDocument();
  });

  it('applies correct CSS classes for styling and animations', () => {
    renderPaymentFailure();
    
    // Check for gradient background
    const backgroundDiv = screen.getByText('Payment Failed').closest('.min-h-screen');
    expect(backgroundDiv).toHaveClass('bg-gradient-to-br', 'from-red-50', 'via-white', 'to-orange-50');
  });

  it('handles console error when openCheckout fails', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockOpenCheckout.mockRejectedValue(new Error('Checkout failed'));
    mockSearchParams.set('product', 'plus_subscription');
    
    renderPaymentFailure();
    
    const retryButton = screen.getByRole('button', { name: /Try Again/ });
    fireEvent.click(retryButton);
    
    await waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to retry payment:', expect.any(Error));
    });
    
    consoleErrorSpy.mockRestore();
  });
});
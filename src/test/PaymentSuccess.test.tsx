import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { PaymentSuccess } from '@/pages/PaymentSuccess';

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

// Mock console.log to avoid noise in tests
const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

const renderPaymentSuccess = () => {
  return render(
    <BrowserRouter>
      <PaymentSuccess />
    </BrowserRouter>
  );
};

describe('PaymentSuccess', () => {
  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
    consoleSpy.mockClear();
  });

  it('renders success message and basic elements', () => {
    renderPaymentSuccess();
    
    expect(screen.getByText('Payment Successful! 🎉')).toBeInTheDocument();
    expect(screen.getByText(/Welcome to/)).toBeInTheDocument();
    expect(screen.getByText('Your Premium Features')).toBeInTheDocument();
    expect(screen.getByText('Start Creating')).toBeInTheDocument();
    expect(screen.getByText('Get Receipt')).toBeInTheDocument();
  });

  it('displays default product name when no product parameter is provided', () => {
    renderPaymentSuccess();
    
    expect(screen.getByText('Welcome to Premium Plan')).toBeInTheDocument();
  });

  it('displays Plus Subscription name when product parameter is plus_subscription', () => {
    mockSearchParams.set('product', 'plus_subscription');
    
    renderPaymentSuccess();
    
    expect(screen.getByText('Welcome to Plus Subscription')).toBeInTheDocument();
  });

  it('displays Plus Subscription features when product is plus_subscription', () => {
    mockSearchParams.set('product', 'plus_subscription');
    
    renderPaymentSuccess();
    
    expect(screen.getByText('10x as many citations in answers')).toBeInTheDocument();
    expect(screen.getByText('Access to Perplexity Labs')).toBeInTheDocument();
    expect(screen.getByText('Unlimited file and photo uploads')).toBeInTheDocument();
    expect(screen.getByText('Extended access to Perplexity Research')).toBeInTheDocument();
    expect(screen.getByText('Extended access to Image generation')).toBeInTheDocument();
    expect(screen.getByText('One subscription for all the latest AI models')).toBeInTheDocument();
    expect(screen.getByText('Exclusive access to Pro Perks')).toBeInTheDocument();
  });

  it('displays default features when product is unknown', () => {
    mockSearchParams.set('product', 'unknown_product');
    
    renderPaymentSuccess();
    
    expect(screen.getByText('Premium features unlocked')).toBeInTheDocument();
    expect(screen.getByText('Priority support')).toBeInTheDocument();
    expect(screen.getByText('Advanced capabilities')).toBeInTheDocument();
  });

  it('displays payment ID when provided in URL parameters', () => {
    const testPaymentId = 'pay_test_123456789';
    mockSearchParams.set('payment_id', testPaymentId);
    
    renderPaymentSuccess();
    
    expect(screen.getByText('Payment ID:')).toBeInTheDocument();
    expect(screen.getByText(testPaymentId)).toBeInTheDocument();
  });

  it('does not display payment ID section when not provided', () => {
    renderPaymentSuccess();
    
    expect(screen.queryByText(/Payment ID:/)).not.toBeInTheDocument();
  });

  it('tracks successful payment when payment_id and product are provided', async () => {
    const testPaymentId = 'pay_test_123456789';
    const testProduct = 'plus_subscription';
    const testSource = 'test_source';
    
    mockSearchParams.set('payment_id', testPaymentId);
    mockSearchParams.set('product', testProduct);
    mockSearchParams.set('source', testSource);
    
    renderPaymentSuccess();
    
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Payment successful:', {
        paymentId: testPaymentId,
        product: testProduct,
        source: testSource
      });
    });
  });

  it('does not track payment when payment_id is missing', async () => {
    mockSearchParams.set('product', 'plus_subscription');
    
    renderPaymentSuccess();
    
    await waitFor(() => {
      expect(consoleSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('Payment successful:'),
        expect.any(Object)
      );
    });
  });

  it('does not track payment when product is missing', async () => {
    mockSearchParams.set('payment_id', 'pay_test_123456789');
    
    renderPaymentSuccess();
    
    await waitFor(() => {
      expect(consoleSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('Payment successful:'),
        expect.any(Object)
      );
    });
  });

  it('renders Start Creating button with correct link', () => {
    renderPaymentSuccess();
    
    const startButton = screen.getByRole('link', { name: /Start Creating/ });
    expect(startButton).toHaveAttribute('href', '/');
  });

  it('renders Get Receipt button that opens email client', () => {
    // Mock window.open
    const mockOpen = vi.fn();
    Object.defineProperty(window, 'open', {
      value: mockOpen,
      writable: true
    });
    
    renderPaymentSuccess();
    
    const receiptButton = screen.getByRole('button', { name: /Get Receipt/ });
    receiptButton.click();
    
    expect(mockOpen).toHaveBeenCalledWith(
      'mailto:support@example.com?subject=Payment Receipt Request',
      '_blank'
    );
  });

  it('displays support contact information', () => {
    renderPaymentSuccess();
    
    expect(screen.getByText('Need help? Contact our support team')).toBeInTheDocument();
    expect(screen.getByText('support@example.com')).toBeInTheDocument();
    
    const supportLink = screen.getByRole('link', { name: 'support@example.com' });
    expect(supportLink).toHaveAttribute('href', 'mailto:support@example.com');
  });

  it('has proper accessibility attributes', () => {
    renderPaymentSuccess();
    
    // Check for proper heading structure
    const mainHeading = screen.getByRole('heading', { level: 1 });
    expect(mainHeading).toHaveTextContent('Payment Successful! 🎉');
    
    const subHeading = screen.getByRole('heading', { level: 2 });
    expect(subHeading).toHaveTextContent('Your Premium Features');
    
    // Check for proper button roles
    expect(screen.getByRole('link', { name: /Start Creating/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Get Receipt/ })).toBeInTheDocument();
  });

  it('applies correct CSS classes for styling and animations', () => {
    renderPaymentSuccess();
    
    // Check for gradient background on the main container
    const backgroundDiv = document.querySelector('.min-h-screen');
    expect(backgroundDiv).toHaveClass('bg-gradient-to-br', 'from-emerald-50', 'via-white', 'to-cyan-50');
  });

  it('renders all feature items with checkmarks', () => {
    mockSearchParams.set('product', 'plus_subscription');
    
    renderPaymentSuccess();
    
    // Should have 7 features for plus subscription
    const featureItems = screen.getAllByText(/citations|Labs|uploads|Research|generation|models|Perks/);
    expect(featureItems).toHaveLength(7);
    
    // Each feature should have a checkmark icon (represented by SVG elements)
    const checkIcons = document.querySelectorAll('svg.lucide-circle-check-big');
    expect(checkIcons.length).toBeGreaterThan(0);
  });
});
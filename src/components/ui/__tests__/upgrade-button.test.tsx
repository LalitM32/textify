import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UpgradeButton } from '../upgrade-button';

// Mock the usePayment hook
const mockOpenCheckout = vi.fn();
const mockCloseCheckout = vi.fn();
const mockClearError = vi.fn();

let mockPaymentState = {
  openCheckout: mockOpenCheckout,
  closeCheckout: mockCloseCheckout,
  isOpen: false,
  isLoading: false,
  error: null,
  lastPaymentEvent: null,
  clearError: mockClearError,
  isInitialized: true
};

vi.mock('@/hooks/use-payment', () => ({
  usePayment: () => mockPaymentState
}));

// Mock the usePaymentNotifications hook
vi.mock('@/hooks/use-payment-notifications', () => ({
  usePaymentNotifications: () => ({
    showPaymentSuccess: vi.fn(),
    showPaymentError: vi.fn(),
    showPaymentProcessing: vi.fn(),
    showPaymentCancelled: vi.fn()
  })
}));

// Mock toast
vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    loading: vi.fn(),
    info: vi.fn()
  }
}));

// Mock lucide-react
vi.mock('lucide-react', () => ({
  Loader2: ({ className }: { className?: string }) => (
    <div data-testid="loader" className={className}>Loading...</div>
  ),
  CheckCircle: ({ className }: { className?: string }) => (
    <div data-testid="check-circle" className={className}>✓</div>
  ),
  XCircle: ({ className }: { className?: string }) => (
    <div data-testid="x-circle" className={className}>✗</div>
  )
}));

// Mock the upgrade modal
vi.mock('../upgrade-modal', () => ({
  UpgradeModal: ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => (
    isOpen ? <div data-testid="upgrade-modal">Modal Content</div> : null
  )
}));

describe('UpgradeButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset mock state
    mockPaymentState = {
      openCheckout: mockOpenCheckout,
      closeCheckout: mockCloseCheckout,
      isOpen: false,
      isLoading: false,
      error: null,
      lastPaymentEvent: null,
      clearError: mockClearError,
      isInitialized: true
    };
  });

  it('should render upgrade button with correct text', () => {
    render(<UpgradeButton />);
    
    expect(screen.getByText('Upgrade to Plus')).toBeInTheDocument();
  });

  it('should call openCheckout when clicked', async () => {
    render(<UpgradeButton />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockOpenCheckout).toHaveBeenCalledWith({
        products: [{
          productId: 'plus_subscription_monthly',
          quantity: 1,
          name: 'Plus Subscription',
          price: 2000,
          description: 'Upgrade productivity and learning with additional access'
        }],
        customerEmail: undefined,
        redirectUrl: `${window.location.origin}/payment-success`,
        queryParams: {
          product: 'plus_subscription',
          source: 'upgrade_button'
        }
      });
    });
  });

  it('should call custom onClick when provided', async () => {
    const mockOnClick = vi.fn();
    render(<UpgradeButton onClick={mockOnClick} />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);

    expect(mockOnClick).toHaveBeenCalled();
    expect(mockOpenCheckout).not.toHaveBeenCalled();
  });

  it('should include customer email when provided', async () => {
    const customerEmail = 'test@example.com';
    render(<UpgradeButton customerEmail={customerEmail} />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockOpenCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          customerEmail
        })
      );
    });
  });

  it('should be disabled when disabled prop is true', () => {
    render(<UpgradeButton disabled={true} />);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('should handle keyboard events', () => {
    const mockOnClick = vi.fn();
    render(<UpgradeButton onClick={mockOnClick} />);
    
    const button = screen.getByRole('button');
    fireEvent.keyDown(button, { key: 'Enter' });

    expect(mockOnClick).toHaveBeenCalled();
  });

  it('should show loading state when payment is processing', () => {
    mockPaymentState = {
      ...mockPaymentState,
      isLoading: true
    };

    render(<UpgradeButton />);
    
    expect(screen.getByText('Opening Checkout...')).toBeInTheDocument();
    expect(screen.getByTestId('loader')).toBeInTheDocument();
  });

  it('should show checkout open state', () => {
    mockPaymentState = {
      ...mockPaymentState,
      isOpen: true,
      isLoading: false
    };

    render(<UpgradeButton />);
    
    expect(screen.getByText('Checkout Open')).toBeInTheDocument();
  });

  it('should show error state when payment system is unavailable', () => {
    mockPaymentState = {
      ...mockPaymentState,
      error: 'Payment system unavailable',
      isInitialized: false,
      isOpen: false,
      isLoading: false
    };

    render(<UpgradeButton />);
    
    expect(screen.getByText('Payment Unavailable')).toBeInTheDocument();
  });
});
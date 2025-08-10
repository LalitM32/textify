import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { PaymentStatus } from '../payment-status';

// Mock lucide-react icons
vi.mock('lucide-react', () => ({
  CheckCircle: ({ className }: { className?: string }) => (
    <div data-testid="check-circle" className={className}>✓</div>
  ),
  XCircle: ({ className }: { className?: string }) => (
    <div data-testid="x-circle" className={className}>✗</div>
  ),
  Loader2: ({ className }: { className?: string }) => (
    <div data-testid="loader" className={className}>Loading...</div>
  ),
  AlertCircle: ({ className }: { className?: string }) => (
    <div data-testid="alert-circle" className={className}>!</div>
  ),
  RefreshCw: ({ className }: { className?: string }) => (
    <div data-testid="refresh" className={className}>↻</div>
  )
}));

// Mock Button component
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, className, ...props }: any) => (
    <button onClick={onClick} className={className} {...props}>
      {children}
    </button>
  )
}));

describe('PaymentStatus', () => {
  it('should render succeeded status correctly', () => {
    render(
      <PaymentStatus 
        status="succeeded" 
        paymentId="pay_123" 
        amount={2000} 
        currency="USD" 
      />
    );

    expect(screen.getByText('Payment Successful')).toBeInTheDocument();
    expect(screen.getByText('Your payment has been processed successfully!')).toBeInTheDocument();
    expect(screen.getByText('$20.00')).toBeInTheDocument();
    expect(screen.getByText('pay_123')).toBeInTheDocument();
    expect(screen.getByTestId('check-circle')).toBeInTheDocument();
  });

  it('should render failed status with retry button', () => {
    const mockOnRetry = vi.fn();
    
    render(
      <PaymentStatus 
        status="failed" 
        error="Card declined" 
        onRetry={mockOnRetry}
      />
    );

    expect(screen.getByText('Payment Failed')).toBeInTheDocument();
    expect(screen.getByText('Card declined')).toBeInTheDocument();
    expect(screen.getByTestId('x-circle')).toBeInTheDocument();
    
    const retryButton = screen.getByText('Try Again');
    expect(retryButton).toBeInTheDocument();
    
    fireEvent.click(retryButton);
    expect(mockOnRetry).toHaveBeenCalled();
  });

  it('should render processing status with spinner', () => {
    render(<PaymentStatus status="processing" />);

    expect(screen.getByText('Processing Payment')).toBeInTheDocument();
    expect(screen.getByText('Please wait while we process your payment...')).toBeInTheDocument();
    expect(screen.getByTestId('loader')).toBeInTheDocument();
  });

  it('should render compact version', () => {
    render(
      <PaymentStatus 
        status="succeeded" 
        amount={1500} 
        currency="USD" 
        compact={true} 
      />
    );

    expect(screen.getByText('Payment Successful')).toBeInTheDocument();
    expect(screen.getByText('$15.00')).toBeInTheDocument();
    expect(screen.getByTestId('check-circle')).toBeInTheDocument();
  });

  it('should handle close button', () => {
    const mockOnClose = vi.fn();
    
    render(
      <PaymentStatus 
        status="succeeded" 
        onClose={mockOnClose}
      />
    );

    const closeButton = screen.getByText('Close');
    fireEvent.click(closeButton);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should format amount correctly for different currencies', () => {
    render(
      <PaymentStatus 
        status="succeeded" 
        amount={5000} 
        currency="EUR" 
        compact={true}
      />
    );

    // Should show formatted amount (may vary based on locale)
    expect(screen.getByText(/50\.00/)).toBeInTheDocument();
  });

  it('should render pending status', () => {
    render(<PaymentStatus status="pending" />);

    expect(screen.getByText('Payment Pending')).toBeInTheDocument();
    expect(screen.getByText('Your payment is being processed...')).toBeInTheDocument();
    expect(screen.getByTestId('alert-circle')).toBeInTheDocument();
  });

  it('should render cancelled status', () => {
    render(<PaymentStatus status="cancelled" />);

    expect(screen.getByText('Payment Cancelled')).toBeInTheDocument();
    expect(screen.getByText('Your payment was cancelled.')).toBeInTheDocument();
    expect(screen.getByTestId('x-circle')).toBeInTheDocument();
  });
});
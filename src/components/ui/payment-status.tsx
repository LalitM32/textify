import React from 'react';
import { CheckCircle, XCircle, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type PaymentStatusType = 'pending' | 'processing' | 'succeeded' | 'failed' | 'cancelled';

interface PaymentStatusProps {
  status: PaymentStatusType;
  paymentId?: string;
  amount?: number;
  currency?: string;
  error?: string;
  onRetry?: () => void;
  onClose?: () => void;
  className?: string;
  compact?: boolean;
}

const statusConfig = {
  pending: {
    icon: AlertCircle,
    color: 'text-yellow-500',
    bgColor: 'bg-yellow-50',
    borderColor: 'border-yellow-200',
    title: 'Payment Pending',
    description: 'Your payment is being processed...'
  },
  processing: {
    icon: Loader2,
    color: 'text-blue-500',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    title: 'Processing Payment',
    description: 'Please wait while we process your payment...'
  },
  succeeded: {
    icon: CheckCircle,
    color: 'text-green-500',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
    title: 'Payment Successful',
    description: 'Your payment has been processed successfully!'
  },
  failed: {
    icon: XCircle,
    color: 'text-red-500',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    title: 'Payment Failed',
    description: 'We encountered an issue processing your payment.'
  },
  cancelled: {
    icon: XCircle,
    color: 'text-gray-500',
    bgColor: 'bg-gray-50',
    borderColor: 'border-gray-200',
    title: 'Payment Cancelled',
    description: 'Your payment was cancelled.'
  }
};

export const PaymentStatus: React.FC<PaymentStatusProps> = ({
  status,
  paymentId,
  amount,
  currency = 'USD',
  error,
  onRetry,
  onClose,
  className,
  compact = false
}) => {
  const config = statusConfig[status];
  const Icon = config.icon;

  const formatAmount = (amount?: number, currency?: string) => {
    if (!amount) return '';
    
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD',
        minimumFractionDigits: 2
      }).format(amount / 100); // Convert from cents
    } catch {
      return `$${(amount / 100).toFixed(2)}`;
    }
  };

  if (compact) {
    return (
      <div className={cn(
        "inline-flex items-center gap-2 px-3 py-2 rounded-lg border",
        config.bgColor,
        config.borderColor,
        className
      )}>
        <Icon 
          size={16} 
          className={cn(
            config.color,
            status === 'processing' && 'animate-spin'
          )} 
        />
        <span className="text-sm font-medium text-gray-900">
          {config.title}
        </span>
        {amount && (
          <span className="text-sm text-gray-600">
            {formatAmount(amount, currency)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={cn(
      "rounded-xl border p-6 shadow-sm transition-all duration-300",
      config.bgColor,
      config.borderColor,
      className
    )}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={cn(
            "p-2 rounded-full",
            config.bgColor === 'bg-green-50' ? 'bg-green-100' :
            config.bgColor === 'bg-red-50' ? 'bg-red-100' :
            config.bgColor === 'bg-blue-50' ? 'bg-blue-100' :
            config.bgColor === 'bg-yellow-50' ? 'bg-yellow-100' : 'bg-gray-100'
          )}>
            <Icon 
              size={24} 
              className={cn(
                config.color,
                status === 'processing' && 'animate-spin'
              )} 
            />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              {config.title}
            </h3>
            <p className="text-sm text-gray-600">
              {error || config.description}
            </p>
          </div>
        </div>
        
        {onClose && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <XCircle size={16} />
          </Button>
        )}
      </div>

      {/* Payment Details */}
      {(amount || paymentId) && (
        <div className="bg-white/50 rounded-lg p-4 mb-4 space-y-2">
          {amount && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Amount:</span>
              <span className="text-sm font-medium text-gray-900">
                {formatAmount(amount, currency)}
              </span>
            </div>
          )}
          {paymentId && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Payment ID:</span>
              <span className="text-xs font-mono text-gray-700 bg-gray-100 px-2 py-1 rounded">
                {paymentId}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {(status === 'failed' || status === 'cancelled') && onRetry && (
        <div className="flex gap-3">
          <Button
            onClick={onRetry}
            size="sm"
            className="flex-1 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-600 hover:to-cyan-600 text-white"
          >
            <RefreshCw size={16} className="mr-2" />
            Try Again
          </Button>
          
          {onClose && (
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              className="px-6"
            >
              Close
            </Button>
          )}
        </div>
      )}

      {status === 'succeeded' && onClose && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="px-6"
          >
            Close
          </Button>
        </div>
      )}
    </div>
  );
};
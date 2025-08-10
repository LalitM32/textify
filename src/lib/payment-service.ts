import { PaymentRequest, PaymentResponse, PaymentDetails, PaymentError } from '@/types/payment';

/**
 * Payment service interface for Dodo Payments integration
 * This interface defines the contract for payment operations
 */
export interface IPaymentService {
  /**
   * Create a new payment
   */
  createPayment(request: PaymentRequest): Promise<PaymentResponse>;

  /**
   * Get payment details by ID
   */
  getPayment(paymentId: string): Promise<PaymentDetails>;

  /**
   * Cancel a payment
   */
  cancelPayment(paymentId: string): Promise<PaymentDetails>;

  /**
   * Verify webhook signature
   */
  verifyWebhook(payload: string, signature: string): boolean;
}

/**
 * Payment service error class
 */
export class PaymentServiceError extends Error {
  public readonly code: string;
  public readonly details?: Record<string, any>;

  constructor(error: PaymentError) {
    super(error.message);
    this.name = 'PaymentServiceError';
    this.code = error.code;
    this.details = error.details;
  }
}

/**
 * Abstract base class for payment service implementations
 */
export abstract class BasePaymentService implements IPaymentService {
  abstract createPayment(request: PaymentRequest): Promise<PaymentResponse>;
  abstract getPayment(paymentId: string): Promise<PaymentDetails>;
  abstract cancelPayment(paymentId: string): Promise<PaymentDetails>;
  abstract verifyWebhook(payload: string, signature: string): boolean;

  /**
   * Handle API errors and convert them to PaymentServiceError
   */
  protected handleError(error: any): never {
    if (error instanceof PaymentServiceError) {
      throw error;
    }

    const paymentError: PaymentError = {
      code: error.code || 'UNKNOWN_ERROR',
      message: error.message || 'An unknown error occurred',
      details: error.details || error,
    };

    throw new PaymentServiceError(paymentError);
  }

  /**
   * Validate payment request before processing
   */
  protected validatePaymentRequest(request: PaymentRequest): void {
    if (!request.customer?.email) {
      throw new PaymentServiceError({
        code: 'INVALID_CUSTOMER',
        message: 'Customer email is required',
      });
    }

    if (!request.customer?.name) {
      throw new PaymentServiceError({
        code: 'INVALID_CUSTOMER',
        message: 'Customer name is required',
      });
    }

    if (!request.billing) {
      throw new PaymentServiceError({
        code: 'INVALID_BILLING',
        message: 'Billing address is required',
      });
    }

    if (!request.productCart || request.productCart.length === 0) {
      throw new PaymentServiceError({
        code: 'INVALID_CART',
        message: 'Product cart cannot be empty',
      });
    }

    if (!request.billingCurrency) {
      throw new PaymentServiceError({
        code: 'INVALID_CURRENCY',
        message: 'Billing currency is required',
      });
    }
  }
}
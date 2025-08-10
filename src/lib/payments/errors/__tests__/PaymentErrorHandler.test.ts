import { describe, it, expect, beforeEach } from 'vitest';
import { PaymentErrorHandler, DetailedPaymentErrorType, PaymentErrorSeverity, ErrorRecoveryAction } from '../PaymentErrorHandler';
import { PaymentErrorType } from '../../types';

describe('PaymentErrorHandler', () => {
  let errorHandler: PaymentErrorHandler;

  beforeEach(() => {
    errorHandler = PaymentErrorHandler.getInstance();
    errorHandler.clearErrorHistory();
  });

  describe('createEnhancedError', () => {
    it('should create enhanced error from string', () => {
      const error = errorHandler.createEnhancedError(
        'Test error message',
        DetailedPaymentErrorType.INVALID_API_KEY
      );

      expect(error.message).toBe('Test error message');
      expect(error.detailedType).toBe(DetailedPaymentErrorType.INVALID_API_KEY);
      expect(error.type).toBe(PaymentErrorType.CONFIGURATION_ERROR);
      expect(error.severity).toBe(PaymentErrorSeverity.CRITICAL);
      expect(error.userMessage).toBe('Payment system configuration error. Please contact support.');
      expect(error.recoverable).toBe(false);
      expect(error.retryable).toBe(false);
      expect(error.supportCode).toBeDefined();
      expect(error.timestamp).toBeInstanceOf(Date);
    });

    it('should create enhanced error from Error instance', () => {
      const originalError = new Error('Network connection failed');
      const error = errorHandler.createEnhancedError(
        originalError,
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );

      expect(error.message).toBe('Network connection failed');
      expect(error.detailedType).toBe(DetailedPaymentErrorType.NETWORK_UNAVAILABLE);
      expect(error.type).toBe(PaymentErrorType.NETWORK_ERROR);
      expect(error.severity).toBe(PaymentErrorSeverity.HIGH);
      expect(error.recoverable).toBe(true);
      expect(error.retryable).toBe(true);
    });

    it('should infer detailed type from error message', () => {
      const error = errorHandler.createEnhancedError('Connection timed out');

      expect(error.detailedType).toBe(DetailedPaymentErrorType.CONNECTION_TIMEOUT);
      expect(error.type).toBe(PaymentErrorType.NETWORK_ERROR);
    });

    it('should include context in enhanced error', () => {
      const context = { userId: '123', operation: 'checkout' };
      const error = errorHandler.createEnhancedError(
        'Test error',
        DetailedPaymentErrorType.INVALID_QUANTITY,
        context
      );

      expect(error.context).toEqual(context);
    });
  });

  describe('getRecoveryOptions', () => {
    it('should return recovery options for retryable error', () => {
      const error = errorHandler.createEnhancedError(
        'Connection timeout',
        DetailedPaymentErrorType.CONNECTION_TIMEOUT
      );

      const options = errorHandler.getRecoveryOptions(error);

      expect(options).toHaveLength(2);
      expect(options[0].action).toBe(ErrorRecoveryAction.RETRY);
      expect(options[1].action).toBe(ErrorRecoveryAction.WAIT_AND_RETRY);
    });

    it('should return contact support option for critical error', () => {
      const error = errorHandler.createEnhancedError(
        'Invalid API key',
        DetailedPaymentErrorType.INVALID_API_KEY
      );

      const options = errorHandler.getRecoveryOptions(error);

      expect(options).toHaveLength(1);
      expect(options[0].action).toBe(ErrorRecoveryAction.CONTACT_SUPPORT);
    });
  });

  describe('isRetryable and isRecoverable', () => {
    it('should correctly identify retryable errors', () => {
      const retryableError = errorHandler.createEnhancedError(
        'Network error',
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );
      const nonRetryableError = errorHandler.createEnhancedError(
        'Invalid API key',
        DetailedPaymentErrorType.INVALID_API_KEY
      );

      expect(errorHandler.isRetryable(retryableError)).toBe(true);
      expect(errorHandler.isRetryable(nonRetryableError)).toBe(false);
    });

    it('should correctly identify recoverable errors', () => {
      const recoverableError = errorHandler.createEnhancedError(
        'Card declined',
        DetailedPaymentErrorType.CARD_DECLINED
      );
      const nonRecoverableError = errorHandler.createEnhancedError(
        'Invalid API key',
        DetailedPaymentErrorType.INVALID_API_KEY
      );

      expect(errorHandler.isRecoverable(recoverableError)).toBe(true);
      expect(errorHandler.isRecoverable(nonRecoverableError)).toBe(false);
    });
  });

  describe('error history', () => {
    it('should maintain error history', () => {
      const error1 = errorHandler.createEnhancedError('Error 1', DetailedPaymentErrorType.NETWORK_UNAVAILABLE);
      const error2 = errorHandler.createEnhancedError('Error 2', DetailedPaymentErrorType.INVALID_API_KEY);

      const history = errorHandler.getErrorHistory();

      expect(history).toHaveLength(2);
      expect(history[0]).toBe(error2); // Most recent first
      expect(history[1]).toBe(error1);
    });

    it('should clear error history', () => {
      errorHandler.createEnhancedError('Error 1', DetailedPaymentErrorType.NETWORK_UNAVAILABLE);
      errorHandler.createEnhancedError('Error 2', DetailedPaymentErrorType.INVALID_API_KEY);

      errorHandler.clearErrorHistory();

      expect(errorHandler.getErrorHistory()).toHaveLength(0);
    });
  });

  describe('error statistics', () => {
    it('should provide error statistics', () => {
      errorHandler.createEnhancedError('Error 1', DetailedPaymentErrorType.NETWORK_UNAVAILABLE);
      errorHandler.createEnhancedError('Error 2', DetailedPaymentErrorType.NETWORK_UNAVAILABLE);
      errorHandler.createEnhancedError('Error 3', DetailedPaymentErrorType.INVALID_API_KEY);

      const stats = errorHandler.getErrorStatistics();

      expect(stats.totalErrors).toBe(3);
      expect(stats.errorsByType[DetailedPaymentErrorType.NETWORK_UNAVAILABLE]).toBe(2);
      expect(stats.errorsByType[DetailedPaymentErrorType.INVALID_API_KEY]).toBe(1);
      expect(stats.errorsBySeverity[PaymentErrorSeverity.HIGH]).toBe(2);
      expect(stats.errorsBySeverity[PaymentErrorSeverity.CRITICAL]).toBe(1);
      expect(stats.retryableErrors).toBe(2);
      expect(stats.recoverableErrors).toBe(2);
    });
  });

  describe('support code generation', () => {
    it('should generate unique support codes', () => {
      const error1 = errorHandler.createEnhancedError('Error 1', DetailedPaymentErrorType.NETWORK_UNAVAILABLE);
      const error2 = errorHandler.createEnhancedError('Error 2', DetailedPaymentErrorType.NETWORK_UNAVAILABLE);

      expect(error1.supportCode).toBeDefined();
      expect(error2.supportCode).toBeDefined();
      expect(error1.supportCode).not.toBe(error2.supportCode);
      expect(error1.supportCode).toMatch(/^NET-[A-Z0-9]+-[A-Z0-9]+$/);
    });
  });

  describe('error message inference', () => {
    const testCases = [
      { message: 'API key is invalid', expectedType: DetailedPaymentErrorType.INVALID_API_KEY },
      { message: 'Connection timed out', expectedType: DetailedPaymentErrorType.CONNECTION_TIMEOUT },
      { message: 'Network unavailable', expectedType: DetailedPaymentErrorType.NETWORK_UNAVAILABLE },
      { message: 'Server error 500', expectedType: DetailedPaymentErrorType.SERVER_ERROR },
      { message: 'Rate limit exceeded', expectedType: DetailedPaymentErrorType.RATE_LIMITED },
      { message: 'Invalid product ID', expectedType: DetailedPaymentErrorType.INVALID_PRODUCT_ID },
      { message: 'Invalid quantity', expectedType: DetailedPaymentErrorType.INVALID_QUANTITY },
      { message: 'Invalid email format', expectedType: DetailedPaymentErrorType.INVALID_EMAIL },
      { message: 'Card was declined', expectedType: DetailedPaymentErrorType.CARD_DECLINED },
      { message: 'Insufficient funds', expectedType: DetailedPaymentErrorType.INSUFFICIENT_FUNDS },
      { message: 'Card has expired', expectedType: DetailedPaymentErrorType.EXPIRED_CARD },
      { message: 'Invalid card number', expectedType: DetailedPaymentErrorType.INVALID_CARD },
      { message: 'SDK not loaded', expectedType: DetailedPaymentErrorType.SDK_NOT_LOADED },
      { message: 'Initialization failed', expectedType: DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED },
      { message: 'Checkout already open', expectedType: DetailedPaymentErrorType.CHECKOUT_ALREADY_OPEN },
      { message: 'Webhook signature invalid', expectedType: DetailedPaymentErrorType.INVALID_WEBHOOK_SIGNATURE },
      { message: 'Webhook processing failed', expectedType: DetailedPaymentErrorType.WEBHOOK_PROCESSING_FAILED },
      { message: 'Unknown error occurred', expectedType: DetailedPaymentErrorType.UNKNOWN_ERROR }
    ];

    testCases.forEach(({ message, expectedType }) => {
      it(`should infer ${expectedType} from message: "${message}"`, () => {
        const error = errorHandler.createEnhancedError(message);
        expect(error.detailedType).toBe(expectedType);
      });
    });
  });
});
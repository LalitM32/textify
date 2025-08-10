import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ErrorRecoveryService, attemptErrorRecovery, executeRecoveryAction } from '../ErrorRecoveryService';
import { PaymentErrorHandler, DetailedPaymentErrorType, ErrorRecoveryAction } from '../PaymentErrorHandler';

describe('ErrorRecoveryService', () => {
  let recoveryService: ErrorRecoveryService;
  let errorHandler: PaymentErrorHandler;

  beforeEach(() => {
    recoveryService = ErrorRecoveryService.getInstance();
    errorHandler = PaymentErrorHandler.getInstance();
    recoveryService.clearRecoveryHistory();
  });

  describe('attemptRecovery', () => {
    it('should attempt automatic recovery for retryable error', async () => {
      const error = errorHandler.createEnhancedError(
        'Network unavailable',
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );

      const result = await recoveryService.attemptRecovery(error);

      // Network errors don't have auto-executable recovery options by default
      expect(result.success).toBe(false);
      expect(result.action).toBe(ErrorRecoveryAction.NONE);
    });

    it('should return no recovery for non-recoverable error', async () => {
      const error = errorHandler.createEnhancedError(
        'Invalid API key',
        DetailedPaymentErrorType.INVALID_API_KEY
      );

      const result = await recoveryService.attemptRecovery(error);

      expect(result.success).toBe(false);
      expect(result.action).toBe(ErrorRecoveryAction.NONE);
    });
  });

  describe('executeRecoveryAction', () => {
    it('should execute retry recovery action', async () => {
      const error = errorHandler.createEnhancedError(
        'Network unavailable',
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );
      const options = recoveryService.getRecoveryOptions(error);
      const retryOption = options.find(opt => opt.action === ErrorRecoveryAction.RETRY);

      expect(retryOption).toBeDefined();

      const result = await recoveryService.executeRecoveryAction(error, retryOption!);

      expect(result.success).toBe(true);
      expect(result.action).toBe(ErrorRecoveryAction.RETRY);
    });

    it('should execute wait and retry recovery action', async () => {
      const error = errorHandler.createEnhancedError(
        'Rate limit exceeded',
        DetailedPaymentErrorType.RATE_LIMITED
      );
      const options = recoveryService.getRecoveryOptions(error);
      const waitRetryOption = options.find(opt => opt.action === ErrorRecoveryAction.WAIT_AND_RETRY);

      expect(waitRetryOption).toBeDefined();

      // Override the delay to be very short for testing
      const testOption = { ...waitRetryOption!, delay: 0.001 }; // 1ms

      const result = await recoveryService.executeRecoveryAction(error, testOption);

      expect(result.success).toBe(true);
      expect(result.action).toBe(ErrorRecoveryAction.WAIT_AND_RETRY);
      expect(result.retryAfter).toBeDefined();
    });

    it('should execute contact support recovery action', async () => {
      const error = errorHandler.createEnhancedError(
        'Invalid API key',
        DetailedPaymentErrorType.INVALID_API_KEY
      );
      const options = recoveryService.getRecoveryOptions(error);
      const supportOption = options.find(opt => opt.action === ErrorRecoveryAction.CONTACT_SUPPORT);

      expect(supportOption).toBeDefined();

      const result = await recoveryService.executeRecoveryAction(error, supportOption!);

      expect(result.success).toBe(true);
      expect(result.action).toBe(ErrorRecoveryAction.CONTACT_SUPPORT);
      expect(result.message).toContain(error.supportCode);
    });

    it('should execute refresh config recovery action', async () => {
      const error = errorHandler.createEnhancedError(
        'Configuration missing',
        DetailedPaymentErrorType.MISSING_CONFIGURATION
      );
      const options = recoveryService.getRecoveryOptions(error);
      const refreshOption = options.find(opt => opt.action === ErrorRecoveryAction.REFRESH_CONFIG);

      expect(refreshOption).toBeDefined();

      const result = await recoveryService.executeRecoveryAction(error, refreshOption!);

      expect(result.success).toBe(true);
      expect(result.action).toBe(ErrorRecoveryAction.REFRESH_CONFIG);
    });

    it('should handle unknown recovery action', async () => {
      const error = errorHandler.createEnhancedError(
        'Test error',
        DetailedPaymentErrorType.UNKNOWN_ERROR
      );
      const unknownOption = {
        action: 'UNKNOWN_ACTION' as ErrorRecoveryAction,
        label: 'Unknown',
        description: 'Unknown action'
      };

      const result = await recoveryService.executeRecoveryAction(error, unknownOption);

      expect(result.success).toBe(false);
      expect(result.message).toContain('No handler available');
    });

    it('should handle recovery action with delay', async () => {
      const error = errorHandler.createEnhancedError(
        'Rate limited',
        DetailedPaymentErrorType.RATE_LIMITED
      );
      const delayedOption = {
        action: ErrorRecoveryAction.WAIT_AND_RETRY,
        label: 'Wait and Retry',
        description: 'Wait before retrying',
        delay: 0.01 // 10ms for testing
      };

      const startTime = Date.now();
      const result = await recoveryService.executeRecoveryAction(error, delayedOption);
      const endTime = Date.now();

      expect(result.success).toBe(true);
      expect(endTime - startTime).toBeGreaterThanOrEqual(10);
    });
  });

  describe('getRecoveryOptions', () => {
    it('should return recovery options for different error types', () => {
      const networkError = errorHandler.createEnhancedError(
        'Network unavailable',
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );
      const configError = errorHandler.createEnhancedError(
        'Invalid API key',
        DetailedPaymentErrorType.INVALID_API_KEY
      );

      const networkOptions = recoveryService.getRecoveryOptions(networkError);
      const configOptions = recoveryService.getRecoveryOptions(configError);

      expect(networkOptions.length).toBeGreaterThan(0);
      expect(configOptions.length).toBeGreaterThan(0);
      expect(networkOptions.some(opt => opt.action === ErrorRecoveryAction.RETRY)).toBe(true);
      expect(configOptions.some(opt => opt.action === ErrorRecoveryAction.CONTACT_SUPPORT)).toBe(true);
    });
  });

  describe('recovery history', () => {
    it('should maintain recovery history', async () => {
      const error = errorHandler.createEnhancedError(
        'Network unavailable',
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );
      const options = recoveryService.getRecoveryOptions(error);
      const retryOption = options.find(opt => opt.action === ErrorRecoveryAction.RETRY);

      await recoveryService.executeRecoveryAction(error, retryOption!);

      const history = recoveryService.getRecoveryHistory();

      expect(history).toHaveLength(1);
      expect(history[0].error).toBe(error);
      expect(history[0].action).toBe(ErrorRecoveryAction.RETRY);
      expect(history[0].result.success).toBe(true);
      expect(history[0].timestamp).toBeInstanceOf(Date);
    });

    it('should clear recovery history', async () => {
      const error = errorHandler.createEnhancedError(
        'Network unavailable',
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );
      const options = recoveryService.getRecoveryOptions(error);
      const retryOption = options.find(opt => opt.action === ErrorRecoveryAction.RETRY);

      await recoveryService.executeRecoveryAction(error, retryOption!);
      recoveryService.clearRecoveryHistory();

      expect(recoveryService.getRecoveryHistory()).toHaveLength(0);
    });
  });

  describe('custom action handlers', () => {
    it('should allow registering custom action handlers', async () => {
      const customAction = 'CUSTOM_ACTION' as ErrorRecoveryAction;
      const customHandler = {
        canHandle: (action: ErrorRecoveryAction) => action === customAction,
        execute: vi.fn().mockResolvedValue({
          success: true,
          action: customAction,
          message: 'Custom action executed'
        })
      };

      recoveryService.registerActionHandler(customAction, customHandler);

      const error = errorHandler.createEnhancedError(
        'Test error',
        DetailedPaymentErrorType.UNKNOWN_ERROR
      );
      const customOption = {
        action: customAction,
        label: 'Custom Action',
        description: 'Custom recovery action'
      };

      const result = await recoveryService.executeRecoveryAction(error, customOption);

      expect(result.success).toBe(true);
      expect(result.action).toBe(customAction);
      expect(customHandler.execute).toHaveBeenCalledWith(error, customOption, undefined);
    });
  });
});

describe('utility functions', () => {
  let errorHandler: PaymentErrorHandler;

  beforeEach(() => {
    errorHandler = PaymentErrorHandler.getInstance();
  });

  describe('attemptErrorRecovery', () => {
    it('should attempt error recovery', async () => {
      const error = errorHandler.createEnhancedError(
        'Network unavailable',
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );

      const result = await attemptErrorRecovery(error);

      expect(result.action).toBe(ErrorRecoveryAction.NONE);
    });
  });

  describe('executeRecoveryAction', () => {
    it('should execute specific recovery action', async () => {
      const error = errorHandler.createEnhancedError(
        'Network unavailable',
        DetailedPaymentErrorType.NETWORK_UNAVAILABLE
      );

      const result = await executeRecoveryAction(error, ErrorRecoveryAction.RETRY);

      expect(result.success).toBe(true);
      expect(result.action).toBe(ErrorRecoveryAction.RETRY);
    });

    it('should handle unavailable recovery action', async () => {
      const error = errorHandler.createEnhancedError(
        'Invalid API key',
        DetailedPaymentErrorType.INVALID_API_KEY
      );

      const result = await executeRecoveryAction(error, ErrorRecoveryAction.RETRY);

      expect(result.success).toBe(false);
      expect(result.message).toContain('not available');
    });
  });
});
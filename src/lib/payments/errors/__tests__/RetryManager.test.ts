import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RetryManager, withRetry, createRetryableOperation } from '../RetryManager';
import { PaymentErrorHandler, DetailedPaymentErrorType } from '../PaymentErrorHandler';

describe('RetryManager', () => {
  let retryManager: RetryManager;
  let errorHandler: PaymentErrorHandler;

  beforeEach(() => {
    retryManager = RetryManager.getInstance();
    errorHandler = PaymentErrorHandler.getInstance();
    retryManager.abortAllRetries();
  });

  describe('executeWithRetry', () => {
    it('should succeed on first attempt', async () => {
      const operation = vi.fn().mockResolvedValue('success');
      
      const result = await retryManager.executeWithRetry(
        operation,
        'test-operation'
      );

      expect(result.success).toBe(true);
      expect(result.result).toBe('success');
      expect(result.attempts).toHaveLength(1);
      expect(result.attempts[0].success).toBe(true);
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should retry on retryable error', async () => {
      const operation = vi.fn()
        .mockRejectedValueOnce(new Error('Connection timeout'))
        .mockResolvedValue('success');

      const result = await retryManager.executeWithRetry(
        operation,
        'test-operation',
        { maxAttempts: 3, baseDelay: 10 }
      );

      expect(result.success).toBe(true);
      expect(result.result).toBe('success');
      expect(result.attempts).toHaveLength(2);
      expect(result.attempts[0].success).toBe(false);
      expect(result.attempts[1].success).toBe(true);
      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('should not retry on non-retryable error', async () => {
      const operation = vi.fn().mockRejectedValue(new Error('Invalid API key'));

      const result = await retryManager.executeWithRetry(
        operation,
        'test-operation',
        { maxAttempts: 3 }
      );

      expect(result.success).toBe(false);
      expect(result.attempts).toHaveLength(1);
      expect(result.attempts[0].success).toBe(false);
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should fail after max attempts', async () => {
      const operation = vi.fn().mockRejectedValue(new Error('Network unavailable'));

      const result = await retryManager.executeWithRetry(
        operation,
        'test-operation',
        { maxAttempts: 2, baseDelay: 10 }
      );

      expect(result.success).toBe(false);
      expect(result.attempts).toHaveLength(2);
      expect(result.attempts.every(attempt => !attempt.success)).toBe(true);
      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('should calculate exponential backoff delay', async () => {
      const operation = vi.fn()
        .mockRejectedValueOnce(new Error('Network unavailable'))
        .mockRejectedValueOnce(new Error('Network unavailable'))
        .mockResolvedValue('success');

      const startTime = Date.now();
      const result = await retryManager.executeWithRetry(
        operation,
        'test-operation',
        { 
          maxAttempts: 3, 
          baseDelay: 100, 
          backoffMultiplier: 2,
          jitterFactor: 0 // Remove jitter for predictable testing
        }
      );

      const endTime = Date.now();
      const totalTime = endTime - startTime;

      expect(result.success).toBe(true);
      expect(result.attempts).toHaveLength(3);
      // Should have waited at least 100ms + 200ms = 300ms
      expect(totalTime).toBeGreaterThanOrEqual(250);
    });

    it('should respect max delay', async () => {
      const operation = vi.fn()
        .mockRejectedValueOnce(new Error('Network unavailable'))
        .mockResolvedValue('success');

      const result = await retryManager.executeWithRetry(
        operation,
        'test-operation',
        { 
          maxAttempts: 2, 
          baseDelay: 10000, // 10 seconds
          maxDelay: 100, // But max 100ms
          jitterFactor: 0
        }
      );

      expect(result.success).toBe(true);
      expect(result.attempts[0].delay).toBeLessThanOrEqual(100);
    });
  });

  describe('abortRetry', () => {
    it('should abort active retry operation', async () => {
      const operation = vi.fn().mockRejectedValue(new Error('Network unavailable'));
      
      const retryPromise = retryManager.executeWithRetry(
        operation,
        'test-operation',
        { maxAttempts: 5, baseDelay: 1000 }
      );

      // Abort after a short delay
      setTimeout(() => {
        retryManager.abortRetry('test-operation');
      }, 50);

      try {
        const result = await retryPromise;
        expect(result.success).toBe(false);
        expect(result.error?.message).toContain('aborted');
      } catch (error) {
        // The operation was aborted, which is expected
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toContain('aborted');
      }
    });

    it('should return false for non-existent operation', () => {
      const result = retryManager.abortRetry('non-existent-operation');
      expect(result).toBe(false);
    });
  });

  describe('getActiveRetries', () => {
    it('should track active retry operations', async () => {
      const operation = vi.fn().mockRejectedValue(new Error('Network unavailable'));
      
      const retryPromise = retryManager.executeWithRetry(
        operation,
        'test-operation',
        { maxAttempts: 5, baseDelay: 1000 }
      );

      // Check that operation is tracked
      const activeRetries = retryManager.getActiveRetries();
      expect(activeRetries).toContain('test-operation');

      // Abort to clean up
      retryManager.abortRetry('test-operation');
      await retryPromise.catch(() => {}); // Ignore the error
    });
  });

  describe('configuration factories', () => {
    it('should create network retry config', () => {
      const config = RetryManager.createNetworkRetryConfig({ maxAttempts: 5 });
      
      expect(config.maxAttempts).toBe(5);
      expect(config.retryableErrors).toContain(DetailedPaymentErrorType.NETWORK_UNAVAILABLE);
      expect(config.retryableErrors).toContain(DetailedPaymentErrorType.CONNECTION_TIMEOUT);
    });

    it('should create SDK retry config', () => {
      const config = RetryManager.createSDKRetryConfig({ baseDelay: 3000 });
      
      expect(config.baseDelay).toBe(3000);
      expect(config.retryableErrors).toContain(DetailedPaymentErrorType.SDK_NOT_LOADED);
      expect(config.retryableErrors).toContain(DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED);
    });

    it('should create webhook retry config', () => {
      const config = RetryManager.createWebhookRetryConfig();
      
      expect(config.maxAttempts).toBe(5);
      expect(config.retryableErrors).toContain(DetailedPaymentErrorType.WEBHOOK_PROCESSING_FAILED);
      expect(config.retryableErrors).toContain(DetailedPaymentErrorType.WEBHOOK_TIMEOUT);
    });
  });
});

describe('withRetry utility', () => {
  it('should retry operation and return result', async () => {
    const operation = vi.fn()
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValue('success');

    const result = await withRetry(operation, 'test-op', { baseDelay: 10 });

    expect(result).toBe('success');
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('should throw error if all retries fail', async () => {
    const operation = vi.fn().mockRejectedValue(new Error('Network unavailable'));

    await expect(withRetry(operation, 'test-op', { maxAttempts: 2, baseDelay: 10 }))
      .rejects.toThrow();
  });
});

describe('createRetryableOperation utility', () => {
  it('should create retryable wrapper function', async () => {
    const originalFn = vi.fn()
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValue('success');

    const retryableFn = createRetryableOperation(
      originalFn,
      'test-function',
      { baseDelay: 10 }
    );

    const result = await retryableFn('arg1', 'arg2');

    expect(result).toBe('success');
    expect(originalFn).toHaveBeenCalledWith('arg1', 'arg2');
    expect(originalFn).toHaveBeenCalledTimes(2);
  });
});
import type { EnhancedPaymentError } from './PaymentErrorHandler';
import { PaymentErrorHandler, DetailedPaymentErrorType } from './PaymentErrorHandler';

/**
 * Retry configuration interface
 */
export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number; // milliseconds
  maxDelay: number; // milliseconds
  backoffMultiplier: number;
  jitterFactor: number; // 0-1, adds randomness to delay
  retryableErrors: DetailedPaymentErrorType[];
}

/**
 * Retry attempt information
 */
export interface RetryAttempt {
  attemptNumber: number;
  timestamp: Date;
  error?: EnhancedPaymentError;
  success: boolean;
  delay?: number;
}

/**
 * Retry operation result
 */
export interface RetryResult<T> {
  success: boolean;
  result?: T;
  error?: EnhancedPaymentError;
  attempts: RetryAttempt[];
  totalDuration: number;
}

/**
 * Default retry configuration
 */
const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffMultiplier: 2,
  jitterFactor: 0.1,
  retryableErrors: [
    DetailedPaymentErrorType.CONNECTION_TIMEOUT,
    DetailedPaymentErrorType.NETWORK_UNAVAILABLE,
    DetailedPaymentErrorType.SERVER_ERROR,
    DetailedPaymentErrorType.RATE_LIMITED,
    DetailedPaymentErrorType.SDK_NOT_LOADED,
    DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED,
    DetailedPaymentErrorType.WEBHOOK_PROCESSING_FAILED,
    DetailedPaymentErrorType.WEBHOOK_TIMEOUT,
    DetailedPaymentErrorType.SERVICE_UNAVAILABLE,
    DetailedPaymentErrorType.UNKNOWN_ERROR
  ]
};

/**
 * Retry manager for handling payment operation retries
 */
export class RetryManager {
  private static instance: RetryManager;
  private errorHandler: PaymentErrorHandler;
  private activeRetries: Map<string, AbortController> = new Map();

  private constructor() {
    this.errorHandler = PaymentErrorHandler.getInstance();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): RetryManager {
    if (!RetryManager.instance) {
      RetryManager.instance = new RetryManager();
    }
    return RetryManager.instance;
  }

  /**
   * Execute an operation with retry logic
   */
  public async executeWithRetry<T>(
    operation: () => Promise<T>,
    operationId: string,
    config: Partial<RetryConfig> = {}
  ): Promise<RetryResult<T>> {
    const finalConfig = { ...DEFAULT_RETRY_CONFIG, ...config };
    const attempts: RetryAttempt[] = [];
    const startTime = Date.now();
    
    // Create abort controller for this operation
    const abortController = new AbortController();
    this.activeRetries.set(operationId, abortController);

    try {
      for (let attemptNumber = 1; attemptNumber <= finalConfig.maxAttempts; attemptNumber++) {
        // Check if operation was aborted
        if (abortController.signal.aborted) {
          throw new Error('Operation was aborted');
        }

        const attemptStart = Date.now();
        
        try {
          const result = await operation();
          
          // Success - record attempt and return
          attempts.push({
            attemptNumber,
            timestamp: new Date(attemptStart),
            success: true
          });

          return {
            success: true,
            result,
            attempts,
            totalDuration: Date.now() - startTime
          };
        } catch (error) {
          // Convert error to enhanced payment error
          const enhancedError = this.errorHandler.createEnhancedError(
            error as Error,
            undefined,
            { operationId, attemptNumber }
          );

          // Record failed attempt
          attempts.push({
            attemptNumber,
            timestamp: new Date(attemptStart),
            success: false,
            error: enhancedError
          });

          // Check if error is retryable
          if (!this.isRetryableError(enhancedError, finalConfig)) {
            return {
              success: false,
              error: enhancedError,
              attempts,
              totalDuration: Date.now() - startTime
            };
          }

          // If this was the last attempt, return failure
          if (attemptNumber >= finalConfig.maxAttempts) {
            return {
              success: false,
              error: enhancedError,
              attempts,
              totalDuration: Date.now() - startTime
            };
          }

          // Calculate delay for next attempt
          const delay = this.calculateDelay(attemptNumber, finalConfig, enhancedError);
          attempts[attempts.length - 1].delay = delay;

          // Wait before next attempt
          await this.delay(delay, abortController.signal);
        }
      }

      // This should never be reached, but just in case
      throw new Error('Unexpected end of retry loop');
    } finally {
      // Clean up abort controller
      this.activeRetries.delete(operationId);
    }
  }

  /**
   * Abort a retry operation
   */
  public abortRetry(operationId: string): boolean {
    const abortController = this.activeRetries.get(operationId);
    if (abortController) {
      abortController.abort();
      this.activeRetries.delete(operationId);
      return true;
    }
    return false;
  }

  /**
   * Abort all active retry operations
   */
  public abortAllRetries(): void {
    for (const [operationId, abortController] of this.activeRetries) {
      abortController.abort();
    }
    this.activeRetries.clear();
  }

  /**
   * Get active retry operations
   */
  public getActiveRetries(): string[] {
    return Array.from(this.activeRetries.keys());
  }

  /**
   * Check if an error is retryable based on configuration
   */
  private isRetryableError(error: EnhancedPaymentError, config: RetryConfig): boolean {
    // Check if error type is in retryable list
    if (!config.retryableErrors.includes(error.detailedType)) {
      return false;
    }

    // Check if error is marked as retryable
    if (!error.retryable) {
      return false;
    }

    return true;
  }

  /**
   * Calculate delay for next retry attempt
   */
  private calculateDelay(
    attemptNumber: number,
    config: RetryConfig,
    error?: EnhancedPaymentError
  ): number {
    // Use error-specific retry delay if available
    let baseDelay = config.baseDelay;
    if (error?.retryAfter) {
      baseDelay = error.retryAfter * 1000; // Convert seconds to milliseconds
    }

    // Calculate exponential backoff
    const exponentialDelay = baseDelay * Math.pow(config.backoffMultiplier, attemptNumber - 1);

    // Add jitter to prevent thundering herd
    const jitter = exponentialDelay * config.jitterFactor * Math.random();
    const delayWithJitter = exponentialDelay + jitter;

    // Ensure delay doesn't exceed maximum
    return Math.min(delayWithJitter, config.maxDelay);
  }

  /**
   * Delay execution for specified milliseconds
   */
  private delay(ms: number, abortSignal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(resolve, ms);

      // Handle abort signal
      if (abortSignal) {
        const abortHandler = () => {
          clearTimeout(timeoutId);
          reject(new Error('Delay was aborted'));
        };

        abortSignal.addEventListener('abort', abortHandler, { once: true });

        // Clean up event listener when promise resolves
        setTimeout(() => {
          abortSignal.removeEventListener('abort', abortHandler);
        }, ms);
      }
    });
  }

  /**
   * Create a retry configuration for specific error types
   */
  public static createConfigForErrorTypes(
    errorTypes: DetailedPaymentErrorType[],
    overrides: Partial<RetryConfig> = {}
  ): RetryConfig {
    return {
      ...DEFAULT_RETRY_CONFIG,
      retryableErrors: errorTypes,
      ...overrides
    };
  }

  /**
   * Create a retry configuration for network errors
   */
  public static createNetworkRetryConfig(overrides: Partial<RetryConfig> = {}): RetryConfig {
    return this.createConfigForErrorTypes([
      DetailedPaymentErrorType.CONNECTION_TIMEOUT,
      DetailedPaymentErrorType.NETWORK_UNAVAILABLE,
      DetailedPaymentErrorType.SERVER_ERROR,
      DetailedPaymentErrorType.RATE_LIMITED,
      DetailedPaymentErrorType.SERVICE_UNAVAILABLE
    ], overrides);
  }

  /**
   * Create a retry configuration for SDK errors
   */
  public static createSDKRetryConfig(overrides: Partial<RetryConfig> = {}): RetryConfig {
    return this.createConfigForErrorTypes([
      DetailedPaymentErrorType.SDK_NOT_LOADED,
      DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED
    ], {
      maxAttempts: 2,
      baseDelay: 2000,
      ...overrides
    });
  }

  /**
   * Create a retry configuration for webhook errors
   */
  public static createWebhookRetryConfig(overrides: Partial<RetryConfig> = {}): RetryConfig {
    return this.createConfigForErrorTypes([
      DetailedPaymentErrorType.WEBHOOK_PROCESSING_FAILED,
      DetailedPaymentErrorType.WEBHOOK_TIMEOUT
    ], {
      maxAttempts: 5,
      baseDelay: 5000,
      maxDelay: 300000, // 5 minutes
      ...overrides
    });
  }
}

/**
 * Utility function to execute operation with retry
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  operationId: string,
  config?: Partial<RetryConfig>
): Promise<T> {
  const retryManager = RetryManager.getInstance();
  const result = await retryManager.executeWithRetry(operation, operationId, config);
  
  if (result.success && result.result !== undefined) {
    return result.result;
  }
  
  throw result.error || new Error('Operation failed after retries');
}

/**
 * Utility function to create a retryable operation wrapper
 */
export function createRetryableOperation<T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  operationName: string,
  config?: Partial<RetryConfig>
) {
  return async (...args: T): Promise<R> => {
    const operationId = `${operationName}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    return withRetry(() => fn(...args), operationId, config);
  };
}
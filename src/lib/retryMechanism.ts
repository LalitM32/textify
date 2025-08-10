/**
 * Advanced retry mechanism for agent operations
 */

import { AgentError, AgentErrorType, RetryConfig } from '@/types/agent';
import { showToast, updateToast, dismissToast } from './errorHandler';

/**
 * Default retry configuration with exponential backoff
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2
};

/**
 * Retry configuration for different error types
 */
export const ERROR_RETRY_CONFIGS: Record<AgentErrorType, Partial<RetryConfig>> = {
  [AgentErrorType.NETWORK_ERROR]: {
    maxAttempts: 5,
    baseDelay: 2000,
    maxDelay: 15000
  },
  [AgentErrorType.API_ERROR]: {
    maxAttempts: 3,
    baseDelay: 3000,
    maxDelay: 12000
  },
  [AgentErrorType.PROCESSING_ERROR]: {
    maxAttempts: 2,
    baseDelay: 1000,
    maxDelay: 5000
  },
  [AgentErrorType.RATE_LIMIT_ERROR]: {
    maxAttempts: 1,
    baseDelay: 60000, // 1 minute
    maxDelay: 300000  // 5 minutes
  },
  [AgentErrorType.UPLOAD_ERROR]: {
    maxAttempts: 4,
    baseDelay: 1500,
    maxDelay: 8000
  },
  [AgentErrorType.STORAGE_ERROR]: {
    maxAttempts: 3,
    baseDelay: 2000,
    maxDelay: 10000
  },
  [AgentErrorType.VALIDATION_ERROR]: {
    maxAttempts: 1, // Don't retry validation errors
    baseDelay: 0,
    maxDelay: 0
  }
};

/**
 * Retry attempt information
 */
export interface RetryAttempt {
  attemptNumber: number;
  totalAttempts: number;
  delay: number;
  error?: AgentError;
  startTime: number;
}

/**
 * Retry callback functions
 */
export interface RetryCallbacks {
  onAttempt?: (attempt: RetryAttempt) => void;
  onSuccess?: (result: any, attempts: number) => void;
  onFailure?: (error: AgentError, attempts: number) => void;
  onRetry?: (attempt: RetryAttempt) => void;
}

/**
 * Retry operation with exponential backoff and user feedback
 */
export async function retryOperation<T>(
  operation: () => Promise<T>,
  config: Partial<RetryConfig> = {},
  callbacks: RetryCallbacks = {}
): Promise<T> {
  const retryConfig = { ...DEFAULT_RETRY_CONFIG, ...config };
  const { onAttempt, onSuccess, onFailure, onRetry } = callbacks;
  
  let lastError: AgentError | null = null;
  let toastId: string | number | null = null;

  for (let attempt = 1; attempt <= retryConfig.maxAttempts; attempt++) {
    const attemptInfo: RetryAttempt = {
      attemptNumber: attempt,
      totalAttempts: retryConfig.maxAttempts,
      delay: 0,
      startTime: Date.now()
    };

    try {
      // Notify attempt start
      if (onAttempt) {
        onAttempt(attemptInfo);
      }

      // Show retry toast for subsequent attempts
      if (attempt > 1) {
        toastId = showToast('loading', `Retrying... (${attempt}/${retryConfig.maxAttempts})`, {
          description: 'Please wait while we try again',
          dismissible: false
        });
      }

      // Execute operation
      const result = await operation();

      // Success - dismiss any retry toast
      if (toastId) {
        dismissToast(toastId);
      }

      // Notify success
      if (onSuccess) {
        onSuccess(result, attempt);
      }

      return result;
    } catch (error) {
      lastError = error as AgentError;
      attemptInfo.error = lastError;

      // Dismiss retry toast if showing
      if (toastId) {
        dismissToast(toastId);
        toastId = null;
      }

      // Check if error is retryable
      if (!isRetryableError(lastError) || attempt === retryConfig.maxAttempts) {
        break;
      }

      // Calculate delay with exponential backoff and jitter
      const baseDelay = retryConfig.baseDelay * Math.pow(retryConfig.backoffMultiplier, attempt - 1);
      const jitter = Math.random() * 0.1 * baseDelay; // Add 10% jitter
      const delay = Math.min(baseDelay + jitter, retryConfig.maxDelay);
      
      attemptInfo.delay = delay;

      // Notify retry
      if (onRetry) {
        onRetry(attemptInfo);
      }

      // Show countdown toast for longer delays
      if (delay > 3000) {
        await showRetryCountdown(delay, attempt, retryConfig.maxAttempts);
      } else {
        await sleep(delay);
      }
    }
  }

  // All retries failed
  if (onFailure && lastError) {
    onFailure(lastError, retryConfig.maxAttempts);
  }

  throw lastError || new Error('Operation failed after retries');
}

/**
 * Check if an error is retryable based on its type
 */
export function isRetryableError(error: AgentError): boolean {
  const retryableTypes = new Set([
    AgentErrorType.NETWORK_ERROR,
    AgentErrorType.API_ERROR,
    AgentErrorType.PROCESSING_ERROR,
    AgentErrorType.RATE_LIMIT_ERROR,
    AgentErrorType.UPLOAD_ERROR,
    AgentErrorType.STORAGE_ERROR
  ]);

  return retryableTypes.has(error.type) && error.retryable !== false;
}

/**
 * Get retry configuration for specific error type
 */
export function getRetryConfigForError(error: AgentError): RetryConfig {
  const baseConfig = DEFAULT_RETRY_CONFIG;
  const errorSpecificConfig = ERROR_RETRY_CONFIGS[error.type] || {};
  
  return { ...baseConfig, ...errorSpecificConfig };
}

/**
 * Show retry countdown with progress
 */
async function showRetryCountdown(
  totalDelay: number,
  attempt: number,
  maxAttempts: number
): Promise<void> {
  const seconds = Math.ceil(totalDelay / 1000);
  let remaining = seconds;

  const toastId = showToast('info', `Retrying in ${remaining}s...`, {
    description: `Attempt ${attempt} of ${maxAttempts} • This usually resolves quickly`,
    dismissible: false
  });

  const interval = setInterval(() => {
    remaining--;
    if (remaining > 0) {
      updateToast(toastId, 'info', `Retrying in ${remaining}s...`, {
        description: `Attempt ${attempt} of ${maxAttempts} • Please wait`
      });
    } else {
      dismissToast(toastId);
      clearInterval(interval);
    }
  }, 1000);

  await sleep(totalDelay);
  clearInterval(interval);
  dismissToast(toastId);
}

/**
 * Show smart retry notification based on error type
 */
export function showSmartRetryNotification(
  error: AgentError,
  attempt: number,
  maxAttempts: number,
  onCancel?: () => void
): string | number {
  const errorSpecificMessages = {
    [AgentErrorType.NETWORK_ERROR]: {
      title: 'Connection Issue',
      description: 'Checking your connection and retrying...',
      tip: 'Make sure you have a stable internet connection'
    },
    [AgentErrorType.API_ERROR]: {
      title: 'Service Temporarily Unavailable',
      description: 'The AI service is busy. Retrying automatically...',
      tip: 'This usually resolves within a few moments'
    },
    [AgentErrorType.RATE_LIMIT_ERROR]: {
      title: 'Too Many Requests',
      description: 'Waiting for rate limit to reset...',
      tip: 'Consider upgrading for higher limits'
    },
    [AgentErrorType.PROCESSING_ERROR]: {
      title: 'Processing Failed',
      description: 'Trying again with optimized settings...',
      tip: 'Try simplifying your prompt if this continues'
    },
    [AgentErrorType.UPLOAD_ERROR]: {
      title: 'Upload Failed',
      description: 'Retrying image upload...',
      tip: 'Check your image file and connection'
    }
  };

  const config = errorSpecificMessages[error.type] || {
    title: 'Retry in Progress',
    description: 'Attempting to resolve the issue...',
    tip: 'Please wait while we try again'
  };

  const fullDescription = [
    config.description,
    `Attempt ${attempt} of ${maxAttempts}`,
    '',
    `💡 ${config.tip}`
  ].join('\n');

  return showToast('loading', config.title, {
    description: fullDescription,
    duration: Infinity,
    dismissible: false,
    action: onCancel ? {
      label: 'Cancel',
      onClick: onCancel
    } : undefined
  });
}

/**
 * Sleep utility for delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry with circuit breaker pattern
 */
export class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  constructor(
    private failureThreshold = 5,
    private recoveryTimeout = 60000 // 1 minute
  ) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime > this.recoveryTimeout) {
        this.state = 'half-open';
      } else {
        throw new Error('Circuit breaker is open');
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failures = 0;
    this.state = 'closed';
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();

    if (this.failures >= this.failureThreshold) {
      this.state = 'open';
      showToast('warning', 'Service Temporarily Disabled', {
        description: 'Too many failures detected. Service will retry automatically.',
        duration: 10000
      });
    }
  }

  getState(): string {
    return this.state;
  }

  reset(): void {
    this.failures = 0;
    this.lastFailureTime = 0;
    this.state = 'closed';
  }
}

/**
 * Retry queue for managing multiple retry operations
 */
export class RetryQueue {
  private queue: Array<{
    id: string;
    operation: () => Promise<any>;
    config: RetryConfig;
    callbacks: RetryCallbacks;
    resolve: (value: any) => void;
    reject: (error: any) => void;
  }> = [];
  
  private processing = false;
  private maxConcurrent = 3;
  private activeOperations = 0;

  async add<T>(
    id: string,
    operation: () => Promise<T>,
    config: Partial<RetryConfig> = {},
    callbacks: RetryCallbacks = {}
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push({
        id,
        operation,
        config: { ...DEFAULT_RETRY_CONFIG, ...config },
        callbacks,
        resolve,
        reject
      });

      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.activeOperations >= this.maxConcurrent) {
      return;
    }

    this.processing = true;

    while (this.queue.length > 0 && this.activeOperations < this.maxConcurrent) {
      const item = this.queue.shift();
      if (!item) continue;

      this.activeOperations++;

      // Process item asynchronously
      this.processItem(item).finally(() => {
        this.activeOperations--;
        this.processQueue(); // Process next items
      });
    }

    this.processing = false;
  }

  private async processItem(item: {
    id: string;
    operation: () => Promise<any>;
    config: RetryConfig;
    callbacks: RetryCallbacks;
    resolve: (value: any) => void;
    reject: (error: any) => void;
  }): Promise<void> {
    try {
      const result = await retryOperation(
        item.operation,
        item.config,
        item.callbacks
      );
      item.resolve(result);
    } catch (error) {
      item.reject(error);
    }
  }

  getQueueLength(): number {
    return this.queue.length;
  }

  getActiveOperations(): number {
    return this.activeOperations;
  }

  clear(): void {
    this.queue.forEach(item => {
      item.reject(new Error('Queue cleared'));
    });
    this.queue = [];
  }
}

/**
 * Global retry queue instance
 */
export const globalRetryQueue = new RetryQueue();

/**
 * Global circuit breaker instance
 */
export const globalCircuitBreaker = new CircuitBreaker();
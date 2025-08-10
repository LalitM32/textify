/**
 * Advanced request queue manager for rate limiting and performance optimization
 */

import { AgentRequest, AgentResponse, AgentError, AgentErrorType } from '@/types/agent';
import { createAgentError } from './errorHandler';

/**
 * Queue configuration
 */
interface QueueConfig {
  maxConcurrent: number;
  maxQueueSize: number;
  rateLimitPerMinute: number;
  priorityLevels: number;
  timeoutMs: number;
  retryDelayMs: number;
}

/**
 * Request priority levels
 */
export enum RequestPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2,
  URGENT = 3
}

/**
 * Queued request interface
 */
interface QueuedRequest {
  id: string;
  request: AgentRequest;
  priority: RequestPriority;
  timestamp: number;
  timeoutId?: NodeJS.Timeout;
  resolve: (value: AgentResponse) => void;
  reject: (error: AgentError) => void;
  retryCount: number;
  maxRetries: number;
}

/**
 * Queue statistics
 */
export interface QueueStats {
  totalRequests: number;
  completedRequests: number;
  failedRequests: number;
  queueLength: number;
  activeRequests: number;
  averageWaitTime: number;
  averageProcessingTime: number;
  rateLimitHits: number;
}

/**
 * Rate limiter for API requests
 */
class RateLimiter {
  private requests: number[] = [];
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor(maxRequestsPerMinute: number) {
    this.maxRequests = maxRequestsPerMinute;
    this.windowMs = 60 * 1000; // 1 minute
  }

  /**
   * Check if request can be made now
   */
  canMakeRequest(): boolean {
    const now = Date.now();
    
    // Remove old requests outside the window
    this.requests = this.requests.filter(time => now - time < this.windowMs);
    
    return this.requests.length < this.maxRequests;
  }

  /**
   * Record a request
   */
  recordRequest(): void {
    this.requests.push(Date.now());
  }

  /**
   * Get time until next request can be made
   */
  getTimeUntilNextRequest(): number {
    if (this.canMakeRequest()) {
      return 0;
    }
    
    const now = Date.now();
    const oldestRequest = Math.min(...this.requests);
    return this.windowMs - (now - oldestRequest);
  }

  /**
   * Get current request count in window
   */
  getCurrentCount(): number {
    const now = Date.now();
    this.requests = this.requests.filter(time => now - time < this.windowMs);
    return this.requests.length;
  }
}

/**
 * Advanced request queue with priority, rate limiting, and optimization
 */
export class RequestQueue {
  private queues: Map<RequestPriority, QueuedRequest[]> = new Map();
  private activeRequests = new Set<string>();
  private rateLimiter: RateLimiter;
  private config: QueueConfig;
  private stats: QueueStats = {
    totalRequests: 0,
    completedRequests: 0,
    failedRequests: 0,
    queueLength: 0,
    activeRequests: 0,
    averageWaitTime: 0,
    averageProcessingTime: 0,
    rateLimitHits: 0
  };
  private processingTimer: NodeJS.Timeout | null = null;
  private waitTimes: number[] = [];
  private processingTimes: number[] = [];

  constructor(config: Partial<QueueConfig> = {}) {
    this.config = {
      maxConcurrent: 3,
      maxQueueSize: 50,
      rateLimitPerMinute: 30,
      priorityLevels: 4,
      timeoutMs: 60000, // 1 minute
      retryDelayMs: 2000,
      ...config
    };

    this.rateLimiter = new RateLimiter(this.config.rateLimitPerMinute);
    
    // Initialize priority queues
    for (let i = 0; i < this.config.priorityLevels; i++) {
      this.queues.set(i as RequestPriority, []);
    }

    this.startProcessing();
  }

  /**
   * Add request to queue
   */
  public async enqueue(
    request: AgentRequest,
    processor: (req: AgentRequest) => Promise<AgentResponse>,
    priority: RequestPriority = RequestPriority.NORMAL,
    maxRetries: number = 2
  ): Promise<AgentResponse> {
    return new Promise((resolve, reject) => {
      // Check queue size limit
      if (this.getTotalQueueLength() >= this.config.maxQueueSize) {
        reject(createAgentError(
          AgentErrorType.RATE_LIMIT_ERROR,
          new Error('Queue is full'),
          'Too many requests in queue. Please try again later.'
        ));
        return;
      }

      const requestId = this.generateRequestId();
      const queuedRequest: QueuedRequest = {
        id: requestId,
        request,
        priority,
        timestamp: Date.now(),
        resolve: (response: AgentResponse) => {
          this.recordCompletion(requestId, true);
          resolve(response);
        },
        reject: (error: AgentError) => {
          this.recordCompletion(requestId, false);
          reject(error);
        },
        retryCount: 0,
        maxRetries
      };

      // Set timeout
      if (this.config.timeoutMs > 0) {
        queuedRequest.timeoutId = setTimeout(() => {
          this.removeFromQueue(requestId);
          reject(createAgentError(
            AgentErrorType.PROCESSING_ERROR,
            new Error('Request timeout'),
            'Request timed out. Please try again.'
          ));
        }, this.config.timeoutMs);
      }

      // Add to appropriate priority queue
      const queue = this.queues.get(priority);
      if (queue) {
        queue.push(queuedRequest);
        this.stats.totalRequests++;
        this.updateQueueStats();
      }

      // Store processor for this request
      this.storeProcessor(requestId, processor);
    });
  }

  /**
   * Start processing queue
   */
  private startProcessing(): void {
    if (this.processingTimer) {
      clearInterval(this.processingTimer);
    }

    this.processingTimer = setInterval(() => {
      this.processQueue();
    }, 100); // Check every 100ms
  }

  /**
   * Process queue based on priority and rate limits
   */
  private async processQueue(): Promise<void> {
    // Check if we can process more requests
    if (this.activeRequests.size >= this.config.maxConcurrent) {
      return;
    }

    // Check rate limit
    if (!this.rateLimiter.canMakeRequest()) {
      this.stats.rateLimitHits++;
      return;
    }

    // Find highest priority request
    const request = this.getNextRequest();
    if (!request) {
      return;
    }

    // Process request
    this.processRequest(request);
  }

  /**
   * Get next request based on priority
   */
  private getNextRequest(): QueuedRequest | null {
    // Check queues from highest to lowest priority
    for (let priority = this.config.priorityLevels - 1; priority >= 0; priority--) {
      const queue = this.queues.get(priority as RequestPriority);
      if (queue && queue.length > 0) {
        return queue.shift()!;
      }
    }
    return null;
  }

  /**
   * Process individual request
   */
  private async processRequest(queuedRequest: QueuedRequest): Promise<void> {
    const { id, request, resolve, reject, retryCount, maxRetries } = queuedRequest;
    
    // Mark as active
    this.activeRequests.add(id);
    this.rateLimiter.recordRequest();
    
    // Record wait time
    const waitTime = Date.now() - queuedRequest.timestamp;
    this.waitTimes.push(waitTime);
    if (this.waitTimes.length > 100) {
      this.waitTimes = this.waitTimes.slice(-100); // Keep last 100
    }

    const startTime = Date.now();

    try {
      // Get processor for this request
      const processor = this.getProcessor(id);
      if (!processor) {
        throw createAgentError(
          AgentErrorType.PROCESSING_ERROR,
          new Error('No processor found'),
          'Internal error: request processor not found'
        );
      }

      // Execute request
      const response = await processor(request);
      
      // Record processing time
      const processingTime = Date.now() - startTime;
      this.processingTimes.push(processingTime);
      if (this.processingTimes.length > 100) {
        this.processingTimes = this.processingTimes.slice(-100);
      }

      // Clear timeout
      if (queuedRequest.timeoutId) {
        clearTimeout(queuedRequest.timeoutId);
      }

      // Resolve with response
      resolve(response);

    } catch (error) {
      const agentError = error as AgentError;
      
      // Check if we should retry
      if (retryCount < maxRetries && this.shouldRetry(agentError)) {
        // Re-queue with higher priority and incremented retry count
        setTimeout(() => {
          const retryRequest: QueuedRequest = {
            ...queuedRequest,
            retryCount: retryCount + 1,
            timestamp: Date.now(),
            priority: Math.min(queuedRequest.priority + 1, RequestPriority.URGENT) as RequestPriority
          };
          
          const queue = this.queues.get(retryRequest.priority);
          if (queue) {
            queue.unshift(retryRequest); // Add to front for faster retry
          }
        }, this.config.retryDelayMs);
      } else {
        // Clear timeout
        if (queuedRequest.timeoutId) {
          clearTimeout(queuedRequest.timeoutId);
        }
        
        // Reject with error
        reject(agentError);
      }
    } finally {
      // Remove from active requests
      this.activeRequests.delete(id);
      this.cleanupProcessor(id);
      this.updateQueueStats();
    }
  }

  /**
   * Check if error should trigger a retry
   */
  private shouldRetry(error: AgentError): boolean {
    const retryableTypes = new Set([
      AgentErrorType.NETWORK_ERROR,
      AgentErrorType.API_ERROR,
      AgentErrorType.RATE_LIMIT_ERROR
    ]);

    return retryableTypes.has(error.type);
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2)}`;
  }

  /**
   * Store processor function for request
   */
  private processors = new Map<string, (req: AgentRequest) => Promise<AgentResponse>>();
  
  private storeProcessor(id: string, processor: (req: AgentRequest) => Promise<AgentResponse>): void {
    this.processors.set(id, processor);
  }

  private getProcessor(id: string): ((req: AgentRequest) => Promise<AgentResponse>) | undefined {
    return this.processors.get(id);
  }

  private cleanupProcessor(id: string): void {
    this.processors.delete(id);
  }

  /**
   * Remove request from queue
   */
  private removeFromQueue(requestId: string): void {
    for (const queue of this.queues.values()) {
      const index = queue.findIndex(req => req.id === requestId);
      if (index !== -1) {
        const request = queue[index];
        if (request.timeoutId) {
          clearTimeout(request.timeoutId);
        }
        queue.splice(index, 1);
        break;
      }
    }
  }

  /**
   * Record request completion
   */
  private recordCompletion(requestId: string, success: boolean): void {
    if (success) {
      this.stats.completedRequests++;
    } else {
      this.stats.failedRequests++;
    }
  }

  /**
   * Update queue statistics
   */
  private updateQueueStats(): void {
    this.stats.queueLength = this.getTotalQueueLength();
    this.stats.activeRequests = this.activeRequests.size;
    
    // Calculate average wait time
    if (this.waitTimes.length > 0) {
      this.stats.averageWaitTime = Math.round(
        this.waitTimes.reduce((sum, time) => sum + time, 0) / this.waitTimes.length
      );
    }
    
    // Calculate average processing time
    if (this.processingTimes.length > 0) {
      this.stats.averageProcessingTime = Math.round(
        this.processingTimes.reduce((sum, time) => sum + time, 0) / this.processingTimes.length
      );
    }
  }

  /**
   * Get total queue length across all priorities
   */
  private getTotalQueueLength(): number {
    let total = 0;
    for (const queue of this.queues.values()) {
      total += queue.length;
    }
    return total;
  }

  /**
   * Get queue statistics
   */
  public getStats(): QueueStats {
    this.updateQueueStats();
    return { ...this.stats };
  }

  /**
   * Get rate limiter status
   */
  public getRateLimiterStatus(): {
    currentCount: number;
    maxRequests: number;
    timeUntilReset: number;
  } {
    return {
      currentCount: this.rateLimiter.getCurrentCount(),
      maxRequests: this.config.rateLimitPerMinute,
      timeUntilReset: this.rateLimiter.getTimeUntilNextRequest()
    };
  }

  /**
   * Clear all queues
   */
  public clear(): void {
    for (const queue of this.queues.values()) {
      for (const request of queue) {
        if (request.timeoutId) {
          clearTimeout(request.timeoutId);
        }
        request.reject(createAgentError(
          AgentErrorType.PROCESSING_ERROR,
          new Error('Queue cleared'),
          'Request was cancelled due to queue reset'
        ));
      }
      queue.length = 0;
    }
    
    this.processors.clear();
    this.activeRequests.clear();
  }

  /**
   * Pause queue processing
   */
  public pause(): void {
    if (this.processingTimer) {
      clearInterval(this.processingTimer);
      this.processingTimer = null;
    }
  }

  /**
   * Resume queue processing
   */
  public resume(): void {
    if (!this.processingTimer) {
      this.startProcessing();
    }
  }

  /**
   * Destroy queue and cleanup
   */
  public destroy(): void {
    this.pause();
    this.clear();
  }
}

/**
 * Global request queue instance
 */
export const globalRequestQueue = new RequestQueue({
  maxConcurrent: 2, // Conservative for API limits
  maxQueueSize: 30,
  rateLimitPerMinute: 20, // Conservative rate limit
  timeoutMs: 90000 // 90 seconds
});

/**
 * Queue-aware request wrapper
 */
export async function withQueue(
  request: AgentRequest,
  processor: (req: AgentRequest) => Promise<AgentResponse>,
  priority: RequestPriority = RequestPriority.NORMAL
): Promise<AgentResponse> {
  return globalRequestQueue.enqueue(request, processor, priority);
}
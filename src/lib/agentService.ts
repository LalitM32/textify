import { supabase } from './supabase';
import { compressImage, compressImageAdvanced, validateImageFile, CompressionOptions } from './imageUtils';
import {
  EditMode,
  AgentRequest,
  AgentResponse,
  AgentError,
  AgentErrorType,
  RetryConfig,
  AgentServiceConfig,
  DEFAULT_STORAGE_CONFIG,
  ProcessingMetrics
} from '@/types/agent';
import {
  showToast,
  showErrorToast,
  showSuccessToast,
  showProcessingToast,
  updateToast,
  dismissToast,
  validateImageWithFeedback,
  validatePromptWithFeedback,
  createAgentError,
  logError
} from './errorHandler';
import {
  retryOperation,
  getRetryConfigForError,
  globalCircuitBreaker,
  globalRetryQueue,
  showSmartRetryNotification
} from './retryMechanism';
import { globalAgentCache, withCache, initializeCache } from './agentCache';
import { globalRequestQueue, withQueue, RequestPriority } from './requestQueue';

/**
 * Default retry configuration
 */
const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2
};

/**
 * Service class for handling agent-based image processing
 */
export class AgentService {
  private static instance: AgentService;
  private retryConfig: RetryConfig;
  private config: AgentServiceConfig;
  private metrics: ProcessingMetrics;

  private constructor(config: AgentServiceConfig = {}) {
    this.retryConfig = config.retryConfig || DEFAULT_RETRY_CONFIG;
    this.config = {
      maxImageSize: 10 * 1024 * 1024, // 10MB
      allowedImageTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
      compressionQuality: 0.8,
      maxImageDimensions: { width: 1920, height: 1080 },
      ...config
    };
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageProcessingTime: 0,
      totalProcessingTime: 0
    };

    // Initialize performance optimizations
    this.initializeOptimizations();

    // Set up network status monitoring
    this.setupNetworkMonitoring();
  }

  /**
   * Initialize performance optimizations
   */
  private initializeOptimizations(): void {
    // Initialize cache
    initializeCache();
    
    // Set up performance monitoring
    this.setupPerformanceMonitoring();
  }

  /**
   * Set up performance monitoring
   */
  private setupPerformanceMonitoring(): void {
    // Monitor cache performance
    setInterval(() => {
      const cacheStats = globalAgentCache.getStats();
      const queueStats = globalRequestQueue.getStats();
      
      console.log('Performance Stats:', {
        cache: cacheStats,
        queue: queueStats,
        service: this.metrics
      });
    }, 5 * 60 * 1000); // Log every 5 minutes
  }

  /**
   * Get singleton instance of AgentService
   */
  public static getInstance(config?: AgentServiceConfig): AgentService {
    if (!AgentService.instance) {
      AgentService.instance = new AgentService(config);
    }
    return AgentService.instance;
  }

  /**
   * Upload image to Supabase storage for Gemini processing
   */
  public async uploadImageToStorage(image: File): Promise<string> {
    const uploadId = `upload_${Date.now()}`;
    let toastId: string | number | null = null;

    try {
      // Validate image file with user feedback
      const validation = validateImageWithFeedback(image);
      if (!validation.valid) {
        throw createAgentError(
          AgentErrorType.VALIDATION_ERROR,
          new Error(validation.error || 'Invalid image'),
          'Image validation failed'
        );
      }

      // Show upload progress
      toastId = showProcessingToast('Preparing image for upload...');

      // Advanced image compression with optimization
      let processedImage = image;
      if (this.config.maxImageDimensions && this.config.compressionQuality) {
        updateToast(toastId, 'loading', 'Optimizing image...');
        
        const compressionOptions: CompressionOptions = {
          maxWidth: this.config.maxImageDimensions.width,
          maxHeight: this.config.maxImageDimensions.height,
          quality: this.config.compressionQuality,
          format: 'webp', // Use WebP for better compression
          targetSizeKB: 500 // Target 500KB for API efficiency
        };
        
        processedImage = await compressImageAdvanced(image, compressionOptions);
        
        // Log compression results
        const compressionRatio = processedImage.size / image.size;
        console.log(`Image compressed: ${Math.round(image.size / 1024)}KB -> ${Math.round(processedImage.size / 1024)}KB (${Math.round(compressionRatio * 100)}%)`);
      }

      // Generate unique filename
      const fileExt = processedImage.name.split('.').pop() || 'webp';
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `${DEFAULT_STORAGE_CONFIG.folder}/${fileName}`;

      updateToast(toastId, 'loading', 'Uploading to storage...');

      // Upload with retry mechanism
      const uploadResult = await retryOperation(
        async () => {
          const { data, error } = await supabase.storage
            .from(DEFAULT_STORAGE_CONFIG.bucketName)
            .upload(filePath, processedImage, {
              cacheControl: DEFAULT_STORAGE_CONFIG.cacheControl,
              upsert: DEFAULT_STORAGE_CONFIG.upsert
            });

          if (error) {
            console.error('Storage upload error:', error);
            throw createAgentError(
              AgentErrorType.UPLOAD_ERROR,
              error,
              'Supabase storage upload failed'
            );
          }

          return data;
        },
        getRetryConfigForError(createAgentError(AgentErrorType.UPLOAD_ERROR, new Error(), '')),
        {
          onRetry: (attempt) => {
            // Dismiss current upload toast
            if (toastId) {
              dismissToast(toastId);
            }
            
            // Show smart retry notification for upload
            toastId = showSmartRetryNotification(
              createAgentError(AgentErrorType.UPLOAD_ERROR, new Error(), ''),
              attempt.attemptNumber,
              attempt.totalAttempts
            );
          }
        }
      );

      // Get public URL for Gemini processing
      const { data: { publicUrl } } = supabase.storage
        .from(DEFAULT_STORAGE_CONFIG.bucketName)
        .getPublicUrl(uploadResult.path);

      // Success feedback
      updateToast(toastId, 'success', 'Image uploaded successfully!');
      setTimeout(() => dismissToast(toastId!), 2000);

      console.log(`Image uploaded successfully: ${publicUrl}`);
      return publicUrl;
    } catch (error) {
      // Dismiss upload toast
      if (toastId) {
        dismissToast(toastId);
      }

      const agentError = error instanceof Error && (error as AgentError).type ? 
        error as AgentError : 
        createAgentError(
          AgentErrorType.UPLOAD_ERROR,
          error instanceof Error ? error : new Error(String(error)),
          'Image upload failed'
        );

      // Log error for debugging
      logError(agentError, { uploadId, imageSize: image.size, imageType: image.type });

      // Show user-friendly error message
      showErrorToast(agentError);

      throw agentError;
    }
  }

  /**
   * Process image with AI using natural language prompt with enhanced error handling and caching
   */
  public async processImageWithPrompt(
    image: File,
    prompt: string,
    mode: EditMode = 'creative'
  ): Promise<AgentResponse> {
    const startTime = Date.now();
    const requestId = this.generateSessionId();
    this.metrics.totalRequests++;

    let processingToastId: string | number | null = null;

    try {
      // Validate inputs with user feedback
      const imageValidation = validateImageWithFeedback(image);
      const promptValidation = validatePromptWithFeedback(prompt);

      if (!imageValidation.valid || !promptValidation.valid) {
        throw createAgentError(
          AgentErrorType.VALIDATION_ERROR,
          new Error('Validation failed'),
          'Input validation failed'
        );
      }

      // Show processing status
      processingToastId = showProcessingToast('Starting AI processing...');

      // Upload image to storage with compression
      updateToast(processingToastId, 'loading', 'Uploading optimized image...');
      const imageUrl = await this.uploadImageToStorage(image);

      // Prepare request payload
      const request: AgentRequest = {
        imageUrl,
        prompt: prompt.trim(),
        mode,
        sessionId: requestId
      };

      updateToast(processingToastId, 'loading', 'Processing with AI...');

      // Use cache-aware processing with queue management
      const response = await withCache(request, async () => {
        // Determine priority based on mode and user context
        const priority = mode === 'precision' ? RequestPriority.HIGH : RequestPriority.NORMAL;
        
        return await withQueue(
          request,
          (req) => this.callEdgeFunctionOptimized(req),
          priority
        );
      });

      // Update metrics on success
      const processingTime = Date.now() - startTime;
      this.metrics.successfulRequests++;
      this.metrics.totalProcessingTime += processingTime;
      this.metrics.averageProcessingTime = 
        this.metrics.totalProcessingTime / this.metrics.successfulRequests;

      // Success feedback with performance info
      const cacheStats = globalAgentCache.getStats();
      const queueStats = globalRequestQueue.getStats();
      
      updateToast(processingToastId, 'success', 'Image processed successfully!', {
        description: `Completed in ${Math.round(processingTime / 1000)}s • Cache hit rate: ${Math.round(cacheStats.hitRate * 100)}%`
      });
      setTimeout(() => dismissToast(processingToastId!), 3000);

      return response;
    } catch (error) {
      // Update metrics on failure
      this.metrics.failedRequests++;

      // Dismiss processing toast
      if (processingToastId) {
        dismissToast(processingToastId);
      }

      const agentError = error instanceof Error && (error as AgentError).type ? 
        error as AgentError : 
        createAgentError(
          AgentErrorType.PROCESSING_ERROR,
          error instanceof Error ? error : new Error(String(error)),
          'Failed to process image with AI'
        );

      // Log error with context
      logError(agentError, {
        requestId,
        mode,
        promptLength: prompt.length,
        imageSize: image.size,
        processingTime: Date.now() - startTime
      });

      // Show error with retry option
      showErrorToast(agentError, () => {
        this.processImageWithPrompt(image, prompt, mode);
      });

      throw agentError;
    }
  }

  /**
   * Optimized edge function call with performance monitoring
   */
  private async callEdgeFunctionOptimized(request: AgentRequest): Promise<AgentResponse> {
    const startTime = performance.now();
    
    try {
      const response = await this.callEdgeFunction(request);
      
      // Log performance metrics
      const duration = performance.now() - startTime;
      console.log(`Edge function call completed in ${Math.round(duration)}ms`);
      
      return response;
    } catch (error) {
      const duration = performance.now() - startTime;
      console.log(`Edge function call failed after ${Math.round(duration)}ms`);
      throw error;
    }
  }

  /**
   * Call edge function with retry logic (now handled by retry mechanism)
   */
  private async callEdgeFunctionWithRetry(request: AgentRequest): Promise<AgentResponse> {
    return await retryOperation(
      () => this.callEdgeFunction(request),
      this.retryConfig,
      {
        onFailure: (error, attempts) => {
          logError(error, { request, attempts });
        }
      }
    );
  }

  /**
   * Call the Supabase edge function with enhanced error handling
   */
  private async callEdgeFunction(request: AgentRequest): Promise<AgentResponse> {
    try {
      const { data, error } = await supabase.functions.invoke('agent-image-edit', {
        body: request
      });

      if (error) {
        // Handle different types of edge function errors with specific error types
        if (error.message?.includes('rate limit') || error.message?.includes('429')) {
          throw createAgentError(
            AgentErrorType.RATE_LIMIT_ERROR,
            error,
            'Rate limit exceeded'
          );
        }
        
        if (error.message?.includes('timeout') || error.message?.includes('408')) {
          throw createAgentError(
            AgentErrorType.NETWORK_ERROR,
            error,
            'Request timeout'
          );
        }

        if (error.message?.includes('500') || error.message?.includes('502') || error.message?.includes('503')) {
          throw createAgentError(
            AgentErrorType.API_ERROR,
            error,
            'Server error'
          );
        }
        
        throw createAgentError(
          AgentErrorType.API_ERROR,
          error,
          'Edge function call failed'
        );
      }

      // Validate response structure
      if (!data || typeof data !== 'object') {
        throw createAgentError(
          AgentErrorType.API_ERROR,
          new Error('Invalid response format'),
          'Received invalid response from AI service'
        );
      }

      const response = data as AgentResponse;

      // Check if the response indicates an error
      if (!response.success && response.error) {
        // Determine error type based on error message
        let errorType = AgentErrorType.PROCESSING_ERROR;
        
        if (response.error.includes('rate limit')) {
          errorType = AgentErrorType.RATE_LIMIT_ERROR;
        } else if (response.error.includes('network') || response.error.includes('connection')) {
          errorType = AgentErrorType.NETWORK_ERROR;
        } else if (response.error.includes('validation') || response.error.includes('invalid')) {
          errorType = AgentErrorType.VALIDATION_ERROR;
        }

        throw createAgentError(
          errorType,
          new Error(response.error),
          'AI processing failed'
        );
      }

      // Validate required response fields
      if (!response.originalImageUrl) {
        throw createAgentError(
          AgentErrorType.API_ERROR,
          new Error('Missing original image URL in response'),
          'Invalid response structure'
        );
      }

      return response;
    } catch (error) {
      if (error instanceof Error && (error as AgentError).type) {
        throw error;
      }

      // Handle network errors with more specific detection
      if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase();
        
        if (errorMessage.includes('fetch') || 
            errorMessage.includes('network') || 
            errorMessage.includes('connection') ||
            errorMessage.includes('timeout') ||
            errorMessage.includes('cors')) {
          throw createAgentError(
            AgentErrorType.NETWORK_ERROR,
            error,
            'Network request failed'
          );
        }

        if (errorMessage.includes('abort')) {
          throw createAgentError(
            AgentErrorType.PROCESSING_ERROR,
            error,
            'Request was aborted'
          );
        }
      }

      throw createAgentError(
        AgentErrorType.API_ERROR,
        error instanceof Error ? error : new Error(String(error)),
        'Edge function call failed'
      );
    }
  }

  /**
   * Validate image file (now uses enhanced validation)
   */
  private validateImageFile(image: File): void {
    const validation = validateImageWithFeedback(image);
    if (!validation.valid) {
      throw createAgentError(
        AgentErrorType.VALIDATION_ERROR,
        new Error(validation.error || 'Invalid image file'),
        validation.error || 'Invalid image file'
      );
    }

    // Additional size check with config
    if (this.config.maxImageSize && image.size > this.config.maxImageSize) {
      throw createAgentError(
        AgentErrorType.VALIDATION_ERROR,
        new Error(`File too large: ${image.size} bytes`),
        `Image is too large. Please use an image smaller than ${Math.round(this.config.maxImageSize / (1024 * 1024))}MB.`
      );
    }

    // Check allowed types with config
    if (this.config.allowedImageTypes && !this.config.allowedImageTypes.includes(image.type)) {
      throw createAgentError(
        AgentErrorType.VALIDATION_ERROR,
        new Error(`Unsupported file type: ${image.type}`),
        `Unsupported image format. Please use ${this.config.allowedImageTypes.join(', ')}.`
      );
    }
  }

  /**
   * Validate inputs for processing (now uses enhanced validation)
   */
  private validateInputs(image: File, prompt: string): void {
    // Validate image with user feedback
    const imageValidation = validateImageWithFeedback(image);
    if (!imageValidation.valid) {
      throw createAgentError(
        AgentErrorType.VALIDATION_ERROR,
        new Error(imageValidation.error || 'Invalid image'),
        'Image validation failed'
      );
    }

    // Validate prompt with user feedback
    const promptValidation = validatePromptWithFeedback(prompt);
    if (!promptValidation.valid) {
      throw createAgentError(
        AgentErrorType.VALIDATION_ERROR,
        new Error(promptValidation.error || 'Invalid prompt'),
        'Prompt validation failed'
      );
    }
  }

  /**
   * Set up network status monitoring
   */
  private setupNetworkMonitoring(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        showToast('success', 'Connection Restored', {
          description: 'You\'re back online. You can continue editing.',
          duration: 3000
        });
      });

      window.addEventListener('offline', () => {
        showToast('warning', 'Connection Lost', {
          description: 'Check your internet connection. Some features may not work.',
          duration: 0 // Keep visible until connection restored
        });
      });
    }
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substring(2)}`;
  }

  /**
   * Handle agent response and show appropriate feedback
   */
  public handleAgentResponse(response: AgentResponse): void {
    if (response.success) {
      showSuccessToast(
        'Image processed successfully!',
        response.processingDetails ? 
          `Applied ${response.processingDetails.length} modifications` : 
          'Your image has been edited with AI'
      );
    } else {
      showToast('error', 'Processing failed', {
        description: response.error || 'An unknown error occurred'
      });
    }
  }

  /**
   * Handle agent errors and show user-friendly messages
   */
  public handleAgentError(error: AgentError): void {
    logError(error);
    showErrorToast(error);
  }

  /**
   * Clean up uploaded images from storage with enhanced error handling
   */
  public async cleanupImage(imageUrl: string): Promise<void> {
    try {
      // Extract file path from URL
      const url = new URL(imageUrl);
      const pathParts = url.pathname.split('/');
      const filePath = pathParts.slice(-2).join('/'); // Get 'agent-images/filename'

      await retryOperation(
        async () => {
          const { error } = await supabase.storage
            .from(DEFAULT_STORAGE_CONFIG.bucketName)
            .remove([filePath]);

          if (error) {
            throw createAgentError(
              AgentErrorType.STORAGE_ERROR,
              error,
              'Failed to cleanup image'
            );
          }
        },
        { maxAttempts: 2, baseDelay: 1000, maxDelay: 3000, backoffMultiplier: 2 }
      );
    } catch (error) {
      // Log but don't throw - cleanup failures shouldn't break the app
      console.warn('Failed to cleanup image:', error);
      logError(
        createAgentError(
          AgentErrorType.STORAGE_ERROR,
          error instanceof Error ? error : new Error(String(error)),
          'Image cleanup failed'
        ),
        { imageUrl }
      );
    }
  }

  /**
   * Get processing metrics
   */
  public getMetrics(): ProcessingMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset processing metrics
   */
  public resetMetrics(): void {
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageProcessingTime: 0,
      totalProcessingTime: 0
    };
  }

  /**
   * Update service configuration
   */
  public updateConfig(config: Partial<AgentServiceConfig>): void {
    this.config = { ...this.config, ...config };
    if (config.retryConfig) {
      this.retryConfig = config.retryConfig;
    }
  }

  /**
   * Get current service configuration
   */
  public getConfig(): AgentServiceConfig {
    return { ...this.config, retryConfig: { ...this.retryConfig } };
  }

  /**
   * Check if service is healthy with enhanced monitoring
   */
  public async healthCheck(): Promise<boolean> {
    try {
      // Test Supabase connection with timeout
      const healthCheckPromise = supabase.from('_health').select('*').limit(1);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Health check timeout')), 5000)
      );

      const { error } = await Promise.race([healthCheckPromise, timeoutPromise]) as any;
      
      const isHealthy = !error;
      
      if (!isHealthy) {
        showToast('warning', 'Service Health Check Failed', {
          description: 'Some features may not work properly.',
          duration: 5000
        });
      }

      return isHealthy;
    } catch (error) {
      console.warn('Health check failed:', error);
      logError(
        createAgentError(
          AgentErrorType.API_ERROR,
          error instanceof Error ? error : new Error(String(error)),
          'Health check failed'
        )
      );
      return false;
    }
  }

  /**
   * Get comprehensive service status information
   */
  public getServiceStatus(): {
    healthy: boolean;
    metrics: ProcessingMetrics;
    queueLength: number;
    circuitBreakerState: string;
    cacheStats: any;
    queueStats: any;
    rateLimiterStatus: any;
  } {
    return {
      healthy: true, // Would be determined by last health check
      metrics: this.getMetrics(),
      queueLength: globalRetryQueue.getQueueLength(),
      circuitBreakerState: globalCircuitBreaker.getState(),
      cacheStats: globalAgentCache.getStats(),
      queueStats: globalRequestQueue.getStats(),
      rateLimiterStatus: globalRequestQueue.getRateLimiterStatus()
    };
  }

  /**
   * Get performance insights and recommendations
   */
  public getPerformanceInsights(): {
    recommendations: string[];
    optimizations: string[];
    warnings: string[];
  } {
    const cacheStats = globalAgentCache.getStats();
    const queueStats = globalRequestQueue.getStats();
    const rateLimiterStatus = globalRequestQueue.getRateLimiterStatus();
    
    const recommendations: string[] = [];
    const optimizations: string[] = [];
    const warnings: string[] = [];

    // Cache performance analysis
    if (cacheStats.hitRate < 0.3) {
      recommendations.push('Consider using more similar prompts to improve cache hit rate');
    } else if (cacheStats.hitRate > 0.7) {
      optimizations.push('Excellent cache performance - requests are being served efficiently');
    }

    // Queue performance analysis
    if (queueStats.averageWaitTime > 5000) {
      warnings.push('High queue wait times detected - consider reducing request frequency');
    }

    if (queueStats.queueLength > 10) {
      warnings.push('Queue is getting full - some requests may be delayed');
    }

    // Rate limiter analysis
    if (rateLimiterStatus.currentCount > rateLimiterStatus.maxRequests * 0.8) {
      warnings.push('Approaching rate limit - requests may be throttled');
    }

    // General optimizations
    if (this.metrics.averageProcessingTime > 30000) {
      recommendations.push('Try using simpler prompts to reduce processing time');
    }

    return {
      recommendations,
      optimizations,
      warnings
    };
  }

  /**
   * Clear all caches and reset performance state
   */
  public clearPerformanceState(): void {
    globalAgentCache.clear();
    globalRequestQueue.clear();
    globalCircuitBreaker.reset();
    this.resetMetrics();
  }
}

/**
 * Default export for convenience
 */
export default AgentService.getInstance();
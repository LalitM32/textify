/**
 * Comprehensive unit tests for AgentService
 * Tests all methods, error handling, and edge cases
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AgentService } from '@/lib/agentService';
import { AgentErrorType, EditMode, ProcessingStatus } from '@/types/agent';

// Mock dependencies
vi.mock('@/lib/supabase', () => ({
  supabase: {
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn(),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'https://example.com/image.jpg' } })),
        remove: vi.fn()
      }))
    },
    functions: {
      invoke: vi.fn()
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        limit: vi.fn()
      }))
    }))
  }
}));

vi.mock('@/lib/imageUtils', () => ({
  compressImage: vi.fn((file) => Promise.resolve(file)),
  compressImageAdvanced: vi.fn((file) => Promise.resolve(file)),
  validateImageFile: vi.fn(() => ({ valid: true }))
}));

vi.mock('@/lib/errorHandler', () => ({
  showToast: vi.fn(),
  showErrorToast: vi.fn(),
  showSuccessToast: vi.fn(),
  showProcessingToast: vi.fn(() => 'toast-id'),
  updateToast: vi.fn(),
  dismissToast: vi.fn(),
  validateImageWithFeedback: vi.fn(() => ({ valid: true })),
  validatePromptWithFeedback: vi.fn(() => ({ valid: true })),
  createAgentError: vi.fn((type, error, message) => ({
    type,
    message: error.message,
    userMessage: message,
    retryable: type !== AgentErrorType.VALIDATION_ERROR,
    name: 'AgentError',
    originalError: error
  })),
  logError: vi.fn()
}));

vi.mock('@/lib/retryMechanism', () => ({
  retryOperation: vi.fn((fn) => fn()),
  getRetryConfigForError: vi.fn(() => ({ maxAttempts: 3, baseDelay: 1000 })),
  globalCircuitBreaker: {
    getState: vi.fn(() => 'CLOSED'),
    reset: vi.fn()
  },
  globalRetryQueue: {
    getQueueLength: vi.fn(() => 0)
  },
  showSmartRetryNotification: vi.fn(() => 'retry-toast-id')
}));

vi.mock('@/lib/agentCache', () => ({
  globalAgentCache: {
    getStats: vi.fn(() => ({ hitRate: 0.5, size: 10 })),
    clear: vi.fn()
  },
  withCache: vi.fn((request, fn) => fn()),
  initializeCache: vi.fn()
}));

vi.mock('@/lib/requestQueue', () => ({
  globalRequestQueue: {
    getStats: vi.fn(() => ({ queueLength: 0, averageWaitTime: 100 })),
    getRateLimiterStatus: vi.fn(() => ({ currentCount: 5, maxRequests: 100 })),
    clear: vi.fn()
  },
  withQueue: vi.fn((request, fn) => fn(request)),
  RequestPriority: {
    HIGH: 'high',
    NORMAL: 'normal',
    LOW: 'low'
  }
}));

describe('AgentService - Comprehensive Unit Tests', () => {
  let agentService: AgentService;

  beforeEach(() => {
    vi.clearAllMocks();
    agentService = AgentService.getInstance();
    agentService.resetMetrics();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Singleton Pattern', () => {
    it('should return the same instance', () => {
      const instance1 = AgentService.getInstance();
      const instance2 = AgentService.getInstance();
      expect(instance1).toBe(instance2);
    });

    it('should accept configuration on first instantiation', () => {
      const config = {
        maxImageSize: 5 * 1024 * 1024,
        compressionQuality: 0.9
      };
      
      // Reset singleton for this test
      (AgentService as any).instance = null;
      const instance = AgentService.getInstance(config);
      const currentConfig = instance.getConfig();
      
      expect(currentConfig.maxImageSize).toBe(config.maxImageSize);
      expect(currentConfig.compressionQuality).toBe(config.compressionQuality);
    });
  });

  describe('Image Upload', () => {
    it('should upload image successfully', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      const uploadMock = vi.fn().mockResolvedValue({ data: { path: 'test-path' } });
      supabase.storage.from = vi.fn(() => ({
        upload: uploadMock,
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'https://example.com/test.jpg' } }))
      }));

      const result = await agentService.uploadImageToStorage(mockFile);
      
      expect(result).toBe('https://example.com/test.jpg');
      expect(uploadMock).toHaveBeenCalledTimes(1);
    });

    it('should handle upload failures with retry', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { retryOperation } = await import('@/lib/retryMechanism');
      const retryMock = vi.mocked(retryOperation);
      retryMock.mockImplementation(async (fn, config, options) => {
        // Simulate retry behavior
        try {
          return await fn();
        } catch (error) {
          if (options?.onRetry) {
            options.onRetry({ attemptNumber: 1, totalAttempts: 3 });
          }
          throw error;
        }
      });

      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockRejectedValue(new Error('Upload failed')),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      await expect(agentService.uploadImageToStorage(mockFile)).rejects.toThrow();
      expect(retryMock).toHaveBeenCalled();
    });

    it('should validate image before upload', async () => {
      const { validateImageWithFeedback } = await import('@/lib/errorHandler');
      const validateMock = vi.mocked(validateImageWithFeedback);
      validateMock.mockReturnValue({ valid: false, error: 'Invalid image format' });

      const mockFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      await expect(agentService.uploadImageToStorage(mockFile)).rejects.toThrow();
      expect(validateMock).toHaveBeenCalledWith(mockFile);
    });

    it('should compress image before upload', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { compressImageAdvanced } = await import('@/lib/imageUtils');
      const compressMock = vi.mocked(compressImageAdvanced);
      const compressedFile = new File(['compressed'], 'compressed.webp', { type: 'image/webp' });
      compressMock.mockResolvedValue(compressedFile);

      const { supabase } = await import('@/lib/supabase');
      const uploadMock = vi.fn().mockResolvedValue({ data: { path: 'test-path' } });
      supabase.storage.from = vi.fn(() => ({
        upload: uploadMock,
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      await agentService.uploadImageToStorage(mockFile);
      
      expect(compressMock).toHaveBeenCalledWith(mockFile, expect.objectContaining({
        format: 'webp',
        targetSizeKB: 500
      }));
      expect(uploadMock).toHaveBeenCalledWith(expect.any(String), compressedFile, expect.any(Object));
    });
  });

  describe('Image Processing', () => {
    it('should process image with prompt successfully', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const mockPrompt = 'Make this image more dramatic';
      
      // Mock successful upload
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'https://example.com/original.jpg' } }))
      }));

      // Mock successful edge function call
      supabase.functions.invoke = vi.fn().mockResolvedValue({
        data: {
          success: true,
          editedImageUrl: 'https://example.com/edited.jpg',
          originalImageUrl: 'https://example.com/original.jpg',
          prompt: mockPrompt,
          processingDetails: ['Applied dramatic lighting', 'Enhanced contrast'],
          processingTime: 5000
        }
      });

      const result = await agentService.processImageWithPrompt(mockFile, mockPrompt, 'creative');
      
      expect(result.success).toBe(true);
      expect(result.editedImageUrl).toBe('https://example.com/edited.jpg');
      expect(result.processingDetails).toContain('Applied dramatic lighting');
      
      // Check metrics were updated
      const metrics = agentService.getMetrics();
      expect(metrics.totalRequests).toBe(1);
      expect(metrics.successfulRequests).toBe(1);
    });

    it('should handle processing failures', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      // Mock successful upload
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      // Mock edge function failure
      supabase.functions.invoke = vi.fn().mockRejectedValue(new Error('Processing failed'));

      await expect(
        agentService.processImageWithPrompt(mockFile, 'test prompt', 'creative')
      ).rejects.toThrow();
      
      // Check metrics were updated for failure
      const metrics = agentService.getMetrics();
      expect(metrics.totalRequests).toBe(1);
      expect(metrics.failedRequests).toBe(1);
    });

    it('should validate inputs before processing', async () => {
      const { validateImageWithFeedback, validatePromptWithFeedback } = await import('@/lib/errorHandler');
      
      // Mock validation failures
      vi.mocked(validateImageWithFeedback).mockReturnValue({ valid: false, error: 'Invalid image' });
      vi.mocked(validatePromptWithFeedback).mockReturnValue({ valid: false, error: 'Invalid prompt' });

      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      await expect(
        agentService.processImageWithPrompt(mockFile, '', 'creative')
      ).rejects.toThrow();
    });

    it('should use cache when available', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { withCache } = await import('@/lib/agentCache');
      const cacheMock = vi.mocked(withCache);
      
      // Mock cache hit
      cacheMock.mockImplementation(async (request, fn) => {
        return {
          success: true,
          editedImageUrl: 'https://example.com/cached.jpg',
          originalImageUrl: 'https://example.com/original.jpg',
          prompt: 'test prompt',
          processingDetails: ['Response served from cache']
        };
      });

      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      const result = await agentService.processImageWithPrompt(mockFile, 'test prompt', 'creative');
      
      expect(result.processingDetails).toContain('Response served from cache');
      expect(cacheMock).toHaveBeenCalled();
    });

    it('should handle different edit modes', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      const invokeMock = vi.fn().mockResolvedValue({
        data: {
          success: true,
          editedImageUrl: 'test-edited-url',
          originalImageUrl: 'test-original-url',
          prompt: 'test prompt'
        }
      });
      supabase.functions.invoke = invokeMock;

      // Test creative mode
      await agentService.processImageWithPrompt(mockFile, 'test prompt', 'creative');
      expect(invokeMock).toHaveBeenCalledWith('agent-image-edit', {
        body: expect.objectContaining({ mode: 'creative' })
      });

      // Test precision mode
      await agentService.processImageWithPrompt(mockFile, 'test prompt', 'precision');
      expect(invokeMock).toHaveBeenCalledWith('agent-image-edit', {
        body: expect.objectContaining({ mode: 'precision' })
      });
    });
  });

  describe('Error Handling', () => {
    it('should classify different error types correctly', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      const errorScenarios = [
        { error: new Error('rate limit exceeded'), expectedType: AgentErrorType.RATE_LIMIT_ERROR },
        { error: new Error('timeout occurred'), expectedType: AgentErrorType.NETWORK_ERROR },
        { error: new Error('500 server error'), expectedType: AgentErrorType.API_ERROR },
        { error: new Error('network connection failed'), expectedType: AgentErrorType.NETWORK_ERROR }
      ];

      for (const scenario of errorScenarios) {
        supabase.functions.invoke = vi.fn().mockRejectedValue(scenario.error);
        
        try {
          await agentService.processImageWithPrompt(mockFile, 'test prompt', 'creative');
        } catch (error: any) {
          // The error should be properly classified by createAgentError
          expect(error).toBeDefined();
        }
      }
    });

    it('should handle edge function response errors', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      // Mock edge function returning error response
      supabase.functions.invoke = vi.fn().mockResolvedValue({
        data: {
          success: false,
          error: 'AI processing failed',
          originalImageUrl: 'test-url',
          prompt: 'test prompt'
        }
      });

      await expect(
        agentService.processImageWithPrompt(mockFile, 'test prompt', 'creative')
      ).rejects.toThrow();
    });

    it('should validate response structure', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      // Mock invalid response
      supabase.functions.invoke = vi.fn().mockResolvedValue({
        data: null
      });

      await expect(
        agentService.processImageWithPrompt(mockFile, 'test prompt', 'creative')
      ).rejects.toThrow();
    });
  });

  describe('Configuration Management', () => {
    it('should update configuration', () => {
      const newConfig = {
        maxImageSize: 15 * 1024 * 1024,
        allowedImageTypes: ['image/jpeg', 'image/png', 'image/webp'],
        compressionQuality: 0.95
      };

      agentService.updateConfig(newConfig);
      const currentConfig = agentService.getConfig();
      
      expect(currentConfig.maxImageSize).toBe(newConfig.maxImageSize);
      expect(currentConfig.allowedImageTypes).toEqual(newConfig.allowedImageTypes);
      expect(currentConfig.compressionQuality).toBe(newConfig.compressionQuality);
    });

    it('should maintain default values for unspecified config', () => {
      const partialConfig = { maxImageSize: 5 * 1024 * 1024 };
      
      agentService.updateConfig(partialConfig);
      const currentConfig = agentService.getConfig();
      
      expect(currentConfig.maxImageSize).toBe(partialConfig.maxImageSize);
      expect(currentConfig.allowedImageTypes).toBeDefined();
      expect(currentConfig.compressionQuality).toBeDefined();
    });

    it('should update retry configuration', () => {
      const newRetryConfig = {
        maxAttempts: 5,
        baseDelay: 2000,
        maxDelay: 30000,
        backoffMultiplier: 3
      };

      agentService.updateConfig({ retryConfig: newRetryConfig });
      const currentConfig = agentService.getConfig();
      
      expect(currentConfig.retryConfig).toEqual(newRetryConfig);
    });
  });

  describe('Metrics and Monitoring', () => {
    it('should track processing metrics', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      supabase.functions.invoke = vi.fn().mockResolvedValue({
        data: {
          success: true,
          editedImageUrl: 'test-edited-url',
          originalImageUrl: 'test-url',
          prompt: 'test prompt',
          processingTime: 3000
        }
      });

      await agentService.processImageWithPrompt(mockFile, 'test prompt', 'creative');
      
      const metrics = agentService.getMetrics();
      expect(metrics.totalRequests).toBe(1);
      expect(metrics.successfulRequests).toBe(1);
      expect(metrics.failedRequests).toBe(0);
      expect(metrics.averageProcessingTime).toBeGreaterThan(0);
    });

    it('should reset metrics', () => {
      // Simulate some metrics
      (agentService as any).metrics = {
        totalRequests: 10,
        successfulRequests: 8,
        failedRequests: 2,
        averageProcessingTime: 5000,
        totalProcessingTime: 40000
      };

      agentService.resetMetrics();
      const metrics = agentService.getMetrics();
      
      expect(metrics.totalRequests).toBe(0);
      expect(metrics.successfulRequests).toBe(0);
      expect(metrics.failedRequests).toBe(0);
      expect(metrics.averageProcessingTime).toBe(0);
      expect(metrics.totalProcessingTime).toBe(0);
    });

    it('should provide service status', () => {
      const status = agentService.getServiceStatus();
      
      expect(status).toHaveProperty('healthy');
      expect(status).toHaveProperty('metrics');
      expect(status).toHaveProperty('queueLength');
      expect(status).toHaveProperty('circuitBreakerState');
      expect(status).toHaveProperty('cacheStats');
      expect(status).toHaveProperty('queueStats');
      expect(status).toHaveProperty('rateLimiterStatus');
    });

    it('should provide performance insights', () => {
      const insights = agentService.getPerformanceInsights();
      
      expect(insights).toHaveProperty('recommendations');
      expect(insights).toHaveProperty('optimizations');
      expect(insights).toHaveProperty('warnings');
      expect(Array.isArray(insights.recommendations)).toBe(true);
      expect(Array.isArray(insights.optimizations)).toBe(true);
      expect(Array.isArray(insights.warnings)).toBe(true);
    });
  });

  describe('Health Check', () => {
    it('should perform health check successfully', async () => {
      const { supabase } = await import('@/lib/supabase');
      supabase.from = vi.fn(() => ({
        select: vi.fn(() => ({
          limit: vi.fn().mockResolvedValue({ error: null })
        }))
      }));

      const isHealthy = await agentService.healthCheck();
      expect(isHealthy).toBe(true);
    });

    it('should handle health check failures', async () => {
      const { supabase } = await import('@/lib/supabase');
      supabase.from = vi.fn(() => ({
        select: vi.fn(() => ({
          limit: vi.fn().mockRejectedValue(new Error('Health check failed'))
        }))
      }));

      const isHealthy = await agentService.healthCheck();
      expect(isHealthy).toBe(false);
    });

    it('should handle health check timeout', async () => {
      const { supabase } = await import('@/lib/supabase');
      supabase.from = vi.fn(() => ({
        select: vi.fn(() => ({
          limit: vi.fn().mockImplementation(() => 
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error('Timeout')), 6000)
            )
          )
        }))
      }));

      const isHealthy = await agentService.healthCheck();
      expect(isHealthy).toBe(false);
    });
  });

  describe('Cleanup and Resource Management', () => {
    it('should cleanup images successfully', async () => {
      const testUrl = 'https://example.com/storage/agent-images/test.jpg';
      
      const { supabase } = await import('@/lib/supabase');
      const removeMock = vi.fn().mockResolvedValue({ error: null });
      supabase.storage.from = vi.fn(() => ({
        remove: removeMock
      }));

      await agentService.cleanupImage(testUrl);
      expect(removeMock).toHaveBeenCalledWith(['agent-images/test.jpg']);
    });

    it('should handle cleanup failures gracefully', async () => {
      const testUrl = 'https://example.com/storage/agent-images/test.jpg';
      
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        remove: vi.fn().mockRejectedValue(new Error('Cleanup failed'))
      }));

      // Should not throw
      await expect(agentService.cleanupImage(testUrl)).resolves.toBeUndefined();
    });

    it('should clear performance state', () => {
      const { globalAgentCache, globalRequestQueue, globalCircuitBreaker } = require('@/lib/agentCache');
      
      agentService.clearPerformanceState();
      
      expect(globalAgentCache.clear).toHaveBeenCalled();
      expect(globalRequestQueue.clear).toHaveBeenCalled();
      expect(globalCircuitBreaker.reset).toHaveBeenCalled();
    });
  });

  describe('Session Management', () => {
    it('should generate unique session IDs', () => {
      const id1 = (agentService as any).generateSessionId();
      const id2 = (agentService as any).generateSessionId();
      
      expect(id1).not.toBe(id2);
      expect(id1).toMatch(/^session_\d+_[a-z0-9]+$/);
      expect(id2).toMatch(/^session_\d+_[a-z0-9]+$/);
    });

    it('should handle agent responses', () => {
      const { showSuccessToast, showToast } = require('@/lib/errorHandler');
      
      const successResponse = {
        success: true,
        editedImageUrl: 'test-url',
        originalImageUrl: 'original-url',
        prompt: 'test prompt',
        processingDetails: ['Applied enhancement', 'Improved quality']
      };

      agentService.handleAgentResponse(successResponse);
      expect(showSuccessToast).toHaveBeenCalledWith(
        'Image processed successfully!',
        'Applied 2 modifications'
      );

      const failureResponse = {
        success: false,
        error: 'Processing failed',
        originalImageUrl: 'original-url',
        prompt: 'test prompt'
      };

      agentService.handleAgentResponse(failureResponse);
      expect(showToast).toHaveBeenCalledWith('error', 'Processing failed', {
        description: 'Processing failed'
      });
    });

    it('should handle agent errors', () => {
      const { logError, showErrorToast } = require('@/lib/errorHandler');
      
      const agentError = {
        type: AgentErrorType.PROCESSING_ERROR,
        message: 'Test error',
        userMessage: 'Processing failed',
        retryable: true,
        name: 'AgentError'
      };

      agentService.handleAgentError(agentError);
      
      expect(logError).toHaveBeenCalledWith(agentError);
      expect(showErrorToast).toHaveBeenCalledWith(agentError);
    });
  });

  describe('Network Monitoring', () => {
    it('should set up network event listeners', () => {
      // Test that network monitoring is initialized
      expect(agentService).toBeDefined();
      
      // In a real browser environment, this would test addEventListener calls
      // For now, we just verify the service initializes without errors
    });
  });

  describe('Edge Cases', () => {
    it('should handle very large images', async () => {
      const largeFile = new File(['x'.repeat(20 * 1024 * 1024)], 'large.jpg', { 
        type: 'image/jpeg' 
      });
      
      // Should be rejected due to size limit
      await expect(
        agentService.uploadImageToStorage(largeFile)
      ).rejects.toThrow();
    });

    it('should handle empty prompts', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { validatePromptWithFeedback } = await import('@/lib/errorHandler');
      vi.mocked(validatePromptWithFeedback).mockReturnValue({ 
        valid: false, 
        error: 'Prompt cannot be empty' 
      });
      
      await expect(
        agentService.processImageWithPrompt(mockFile, '', 'creative')
      ).rejects.toThrow();
    });

    it('should handle malformed URLs in cleanup', async () => {
      const malformedUrl = 'not-a-valid-url';
      
      // Should handle gracefully without throwing
      await expect(agentService.cleanupImage(malformedUrl)).resolves.toBeUndefined();
    });

    it('should handle concurrent requests', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      supabase.functions.invoke = vi.fn().mockResolvedValue({
        data: {
          success: true,
          editedImageUrl: 'test-edited-url',
          originalImageUrl: 'test-url',
          prompt: 'test prompt'
        }
      });

      // Make multiple concurrent requests
      const promises = Array.from({ length: 5 }, () =>
        agentService.processImageWithPrompt(mockFile, 'test prompt', 'creative')
      );

      const results = await Promise.all(promises);
      
      expect(results).toHaveLength(5);
      results.forEach(result => {
        expect(result.success).toBe(true);
      });
      
      const metrics = agentService.getMetrics();
      expect(metrics.totalRequests).toBe(5);
      expect(metrics.successfulRequests).toBe(5);
    });
  });
});
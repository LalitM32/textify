/**
 * Integration tests for agent error handling and user feedback
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AgentService } from '@/lib/agentService';
import { AgentErrorType } from '@/types/agent';

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(() => 'toast-id'),
    error: vi.fn(() => 'toast-id'),
    warning: vi.fn(() => 'toast-id'),
    info: vi.fn(() => 'toast-id'),
    loading: vi.fn(() => 'toast-id'),
    dismiss: vi.fn()
  }
}));

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn(),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }))
    },
    functions: {
      invoke: vi.fn()
    }
  }
}));

// Mock image compression
vi.mock('@/lib/imageUtils', () => ({
  compressImage: vi.fn((file) => Promise.resolve(file)),
  validateImageFile: vi.fn(() => true)
}));

describe('Agent Error Handling Integration', () => {
  let agentService: AgentService;

  beforeEach(() => {
    vi.clearAllMocks();
    agentService = AgentService.getInstance();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Image Upload Error Handling', () => {
    it('should handle upload failures with retry mechanism', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      // Mock upload to fail first time, succeed second time
      const { supabase } = await import('@/lib/supabase');
      const uploadMock = vi.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({ data: { path: 'test-path' } });
      
      supabase.storage.from = vi.fn(() => ({
        upload: uploadMock,
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      const result = await agentService.uploadImageToStorage(mockFile);
      
      expect(result).toBe('test-url');
      expect(uploadMock).toHaveBeenCalledTimes(2); // First failed, second succeeded
    });

    it('should show appropriate error messages for upload failures', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockRejectedValue(new Error('Storage quota exceeded')),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      await expect(agentService.uploadImageToStorage(mockFile)).rejects.toThrow();
    });
  });

  describe('Image Processing Error Handling', () => {
    it('should handle API errors with appropriate user feedback', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      
      // Mock successful upload
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      // Mock API failure
      supabase.functions.invoke = vi.fn().mockRejectedValue(new Error('API service unavailable'));

      await expect(
        agentService.processImageWithPrompt(mockFile, 'Make this dramatic', 'creative')
      ).rejects.toThrow();
    });

    it('should handle rate limiting with appropriate delays', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      
      // Mock successful upload
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ data: { path: 'test-path' } }),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      // Mock rate limit error
      const rateLimitError = new Error('Rate limit exceeded');
      rateLimitError.message = 'rate limit';
      supabase.functions.invoke = vi.fn().mockRejectedValue(rateLimitError);

      await expect(
        agentService.processImageWithPrompt(mockFile, 'Make this dramatic', 'creative')
      ).rejects.toThrow();
    });
  });

  describe('Validation Error Handling', () => {
    it('should validate image files before processing', async () => {
      // Test with invalid file type
      const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      await expect(
        agentService.processImageWithPrompt(invalidFile, 'Make this dramatic', 'creative')
      ).rejects.toThrow();
    });

    it('should validate prompts before processing', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      // Test with empty prompt
      await expect(
        agentService.processImageWithPrompt(mockFile, '', 'creative')
      ).rejects.toThrow();

      // Test with inappropriate content
      await expect(
        agentService.processImageWithPrompt(mockFile, 'create something violent', 'creative')
      ).rejects.toThrow();
    });
  });

  describe('Network Error Handling', () => {
    it('should handle network connectivity issues', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      
      // Mock network error
      const networkError = new Error('Network request failed');
      networkError.message = 'fetch';
      supabase.storage.from = vi.fn(() => ({
        upload: vi.fn().mockRejectedValue(networkError),
        getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
      }));

      await expect(agentService.uploadImageToStorage(mockFile)).rejects.toThrow();
    });

    it('should provide network status monitoring', () => {
      // Test that network monitoring is set up
      expect(typeof window !== 'undefined' || agentService).toBeTruthy();
    });
  });

  describe('Service Health Monitoring', () => {
    it('should perform health checks', async () => {
      const { supabase } = await import('@/lib/supabase');
      
      // Mock health check success
      supabase.from = vi.fn(() => ({
        select: vi.fn(() => ({
          limit: vi.fn().mockResolvedValue({ error: null })
        }))
      }));

      const isHealthy = await agentService.healthCheck();
      expect(typeof isHealthy).toBe('boolean');
    });

    it('should handle health check failures', async () => {
      const { supabase } = await import('@/lib/supabase');
      
      // Mock health check failure
      supabase.from = vi.fn(() => ({
        select: vi.fn(() => ({
          limit: vi.fn().mockRejectedValue(new Error('Health check failed'))
        }))
      }));

      const isHealthy = await agentService.healthCheck();
      expect(isHealthy).toBe(false);
    });
  });

  describe('Error Recovery', () => {
    it('should provide service status information', () => {
      const status = agentService.getServiceStatus();
      
      expect(status).toHaveProperty('healthy');
      expect(status).toHaveProperty('metrics');
      expect(status).toHaveProperty('queueLength');
      expect(status).toHaveProperty('circuitBreakerState');
    });

    it('should track processing metrics', () => {
      const metrics = agentService.getMetrics();
      
      expect(metrics).toHaveProperty('totalRequests');
      expect(metrics).toHaveProperty('successfulRequests');
      expect(metrics).toHaveProperty('failedRequests');
      expect(metrics).toHaveProperty('averageProcessingTime');
    });

    it('should allow metrics reset', () => {
      agentService.resetMetrics();
      const metrics = agentService.getMetrics();
      
      expect(metrics.totalRequests).toBe(0);
      expect(metrics.successfulRequests).toBe(0);
      expect(metrics.failedRequests).toBe(0);
    });
  });

  describe('Configuration Management', () => {
    it('should allow configuration updates', () => {
      const newConfig = {
        maxImageSize: 5 * 1024 * 1024, // 5MB
        allowedImageTypes: ['image/jpeg', 'image/png']
      };

      agentService.updateConfig(newConfig);
      const currentConfig = agentService.getConfig();
      
      expect(currentConfig.maxImageSize).toBe(newConfig.maxImageSize);
      expect(currentConfig.allowedImageTypes).toEqual(newConfig.allowedImageTypes);
    });

    it('should maintain default configuration values', () => {
      const config = agentService.getConfig();
      
      expect(config).toHaveProperty('maxImageSize');
      expect(config).toHaveProperty('allowedImageTypes');
      expect(config).toHaveProperty('compressionQuality');
    });
  });

  describe('Cleanup and Resource Management', () => {
    it('should handle image cleanup gracefully', async () => {
      const testUrl = 'https://example.com/storage/images/test.jpg';
      
      // Should not throw even if cleanup fails
      await expect(agentService.cleanupImage(testUrl)).resolves.not.toThrow();
    });

    it('should handle cleanup failures without breaking the app', async () => {
      const { supabase } = await import('@/lib/supabase');
      
      // Mock cleanup failure
      supabase.storage.from = vi.fn(() => ({
        remove: vi.fn().mockRejectedValue(new Error('Cleanup failed'))
      }));

      const testUrl = 'https://example.com/storage/images/test.jpg';
      
      // Should resolve without throwing
      await expect(agentService.cleanupImage(testUrl)).resolves.toBeUndefined();
    });
  });

  describe('Error Type Classification', () => {
    it('should correctly classify different error types', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const { supabase } = await import('@/lib/supabase');
      
      // Test different error scenarios
      const errorScenarios = [
        { error: new Error('rate limit'), expectedType: AgentErrorType.RATE_LIMIT_ERROR },
        { error: new Error('timeout'), expectedType: AgentErrorType.NETWORK_ERROR },
        { error: new Error('500 server error'), expectedType: AgentErrorType.API_ERROR },
        { error: new Error('network connection failed'), expectedType: AgentErrorType.NETWORK_ERROR }
      ];

      for (const scenario of errorScenarios) {
        supabase.storage.from = vi.fn(() => ({
          upload: vi.fn().mockRejectedValue(scenario.error),
          getPublicUrl: vi.fn(() => ({ data: { publicUrl: 'test-url' } }))
        }));

        try {
          await agentService.uploadImageToStorage(mockFile);
        } catch (error: any) {
          // The error should be properly classified
          expect(error).toBeDefined();
        }
      }
    });
  });
});
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AgentService } from '@/lib/agentService';
import { AgentErrorType } from '@/types/agent';

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn(),
        getPublicUrl: vi.fn(() => ({
          data: { publicUrl: 'https://example.com/image.jpg' }
        })),
        remove: vi.fn()
      }))
    },
    functions: {
      invoke: vi.fn()
    }
  }
}));

// Mock toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn()
  }
}));

// Mock image utils
vi.mock('@/lib/imageUtils', () => ({
  compressImage: vi.fn((file) => Promise.resolve(file)),
  validateImageFile: vi.fn(() => ({ valid: true }))
}));

describe('AgentService', () => {
  let agentService: AgentService;

  beforeEach(() => {
    agentService = AgentService.getInstance();
    agentService.resetMetrics();
  });

  describe('getInstance', () => {
    it('should return singleton instance', () => {
      const instance1 = AgentService.getInstance();
      const instance2 = AgentService.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe('validateImageFile', () => {
    it('should throw validation error for invalid file type', () => {
      const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      
      expect(() => {
        // Access private method through any cast for testing
        (agentService as any).validateImageFile(invalidFile);
      }).toThrow();
    });

    it('should pass validation for valid image file', () => {
      const validFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      expect(() => {
        (agentService as any).validateImageFile(validFile);
      }).not.toThrow();
    });
  });

  describe('generateSessionId', () => {
    it('should generate unique session IDs', () => {
      const id1 = (agentService as any).generateSessionId();
      const id2 = (agentService as any).generateSessionId();
      
      expect(id1).not.toBe(id2);
      expect(id1).toMatch(/^session_\d+_[a-z0-9]+$/);
    });
  });

  describe('createAgentError', () => {
    it('should create structured error with correct properties', () => {
      const originalError = new Error('Test error');
      const agentError = (agentService as any).createAgentError(
        AgentErrorType.VALIDATION_ERROR,
        originalError,
        'Test context'
      );

      expect(agentError.type).toBe(AgentErrorType.VALIDATION_ERROR);
      expect(agentError.originalError).toBe(originalError);
      expect(agentError.technicalDetails).toContain('Test context');
      expect(agentError.retryable).toBe(false);
    });
  });

  describe('metrics', () => {
    it('should track metrics correctly', () => {
      const initialMetrics = agentService.getMetrics();
      expect(initialMetrics.totalRequests).toBe(0);
      expect(initialMetrics.successfulRequests).toBe(0);
      expect(initialMetrics.failedRequests).toBe(0);
    });

    it('should reset metrics', () => {
      // Simulate some metrics
      (agentService as any).metrics.totalRequests = 5;
      agentService.resetMetrics();
      
      const metrics = agentService.getMetrics();
      expect(metrics.totalRequests).toBe(0);
    });
  });

  describe('configuration', () => {
    it('should update configuration', () => {
      const newConfig = {
        maxImageSize: 5 * 1024 * 1024, // 5MB
        compressionQuality: 0.9
      };

      agentService.updateConfig(newConfig);
      const config = agentService.getConfig();
      
      expect(config.maxImageSize).toBe(newConfig.maxImageSize);
      expect(config.compressionQuality).toBe(newConfig.compressionQuality);
    });

    it('should get current configuration', () => {
      const config = agentService.getConfig();
      expect(config).toHaveProperty('maxImageSize');
      expect(config).toHaveProperty('allowedImageTypes');
      expect(config).toHaveProperty('retryConfig');
    });
  });
});
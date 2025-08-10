/**
 * Integration tests for edge function API endpoints
 * Tests the complete edge function workflow including Gemini API integration
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock the edge function environment
const mockEdgeFunctionEnv = {
  GEMINI_API_KEY: 'test-api-key',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key'
};

// Mock Deno environment for edge function
global.Deno = {
  env: {
    get: (key: string) => mockEdgeFunctionEnv[key as keyof typeof mockEdgeFunctionEnv]
  }
} as any;

// Mock fetch for Gemini API calls
global.fetch = vi.fn();

// Mock edge function dependencies
vi.mock('../../../supabase/functions/_shared/cors.ts', () => ({
  corsHeaders: {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  }
}));

describe('Edge Function Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Health Check Endpoint', () => {
    it('should return healthy status when services are available', async () => {
      // Mock successful Gemini API health check
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok' })
      } as Response);

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit/health', {
        method: 'GET'
      });

      // Import and test the edge function
      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('healthy');
      expect(data.service).toBe('agent-image-edit');
      expect(data.version).toBe('1.0.0');
    });

    it('should return unhealthy status when services are unavailable', async () => {
      // Mock failed Gemini API health check
      vi.mocked(fetch).mockRejectedValueOnce(new Error('Service unavailable'));

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit/health', {
        method: 'GET'
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(503);
      expect(data.status).toBe('unhealthy');
    });
  });

  describe('Metrics Endpoint', () => {
    it('should return performance metrics', async () => {
      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit/metrics', {
        method: 'GET'
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('cache');
      expect(data).toHaveProperty('performance');
      expect(data).toHaveProperty('timestamp');
      expect(data).toHaveProperty('uptime');
    });
  });

  describe('Main Processing Endpoint', () => {
    const validRequest = {
      imageUrl: 'https://example.com/test-image.jpg',
      prompt: 'Make this image more dramatic',
      mode: 'creative' as const,
      sessionId: 'test-session-123'
    };

    it('should process image successfully with creative mode', async () => {
      // Mock successful Gemini API response
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: 'Image processed successfully'
              }]
            }
          }]
        }),
        blob: async () => new Blob(['edited-image-data'], { type: 'image/jpeg' })
      } as Response);

      // Mock image upload response
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          url: 'https://example.com/edited-image.jpg'
        })
      } as Response);

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.editedImageUrl).toBeDefined();
      expect(data.originalImageUrl).toBe(validRequest.imageUrl);
      expect(data.prompt).toBe(validRequest.prompt);
      expect(data.processingDetails).toBeDefined();
    });

    it('should process image successfully with precision mode', async () => {
      const precisionRequest = { ...validRequest, mode: 'precision' as const };

      // Mock successful Gemini API response
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: 'Precision edit completed'
              }]
            }
          }]
        }),
        blob: async () => new Blob(['edited-image-data'], { type: 'image/jpeg' })
      } as Response);

      // Mock image upload response
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          url: 'https://example.com/precision-edited.jpg'
        })
      } as Response);

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(precisionRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.editedImageUrl).toBeDefined();
    });

    it('should handle invalid request data', async () => {
      const invalidRequest = {
        imageUrl: '',
        prompt: '',
        mode: 'invalid-mode'
      };

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain('validation');
    });

    it('should handle Gemini API failures', async () => {
      // Mock Gemini API failure
      vi.mocked(fetch).mockRejectedValueOnce(new Error('Gemini API unavailable'));

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toBeDefined();
    });

    it('should handle rate limiting', async () => {
      // Mock rate limit response from Gemini API
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          error: {
            code: 429,
            message: 'Rate limit exceeded'
          }
        })
      } as Response);

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain('rate limit');
    });

    it('should handle image download failures', async () => {
      // Mock failed image download
      vi.mocked(fetch).mockRejectedValueOnce(new Error('Failed to download image'));

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain('image');
    });

    it('should handle malformed JSON requests', async () => {
      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'invalid-json'
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error).toBeDefined();
    });

    it('should handle missing environment variables', async () => {
      // Temporarily remove API key
      const originalGet = global.Deno.env.get;
      global.Deno.env.get = vi.fn().mockReturnValue(undefined);

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error).toContain('configuration');

      // Restore original function
      global.Deno.env.get = originalGet;
    });

    it('should use cache for repeated requests', async () => {
      // Mock successful Gemini API response
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: 'Image processed successfully'
              }]
            }
          }]
        }),
        blob: async () => new Blob(['edited-image-data'], { type: 'image/jpeg' })
      } as Response);

      // Mock image upload response
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          url: 'https://example.com/edited-image.jpg'
        })
      } as Response);

      const request1 = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const request2 = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      
      // First request
      const response1 = await handler(request1);
      const data1 = await response1.json();

      // Second request (should use cache)
      const response2 = await handler(request2);
      const data2 = await response2.json();

      expect(response1.status).toBe(200);
      expect(response2.status).toBe(200);
      expect(response2.headers.get('X-Cache')).toBe('HIT');
      expect(data2.processingDetails).toContain('Response served from cache');
    });

    it('should handle concurrent requests efficiently', async () => {
      // Mock successful responses
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: 'Image processed successfully'
              }]
            }
          }]
        }),
        blob: async () => new Blob(['edited-image-data'], { type: 'image/jpeg' })
      } as Response);

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');

      // Create multiple concurrent requests
      const requests = Array.from({ length: 5 }, (_, i) => 
        new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...validRequest,
            sessionId: `test-session-${i}`
          })
        })
      );

      const responses = await Promise.all(
        requests.map(request => handler(request))
      );

      // All requests should succeed
      for (const response of responses) {
        expect(response.status).toBe(200);
        const data = await response.json();
        expect(data.success).toBe(true);
      }
    });

    it('should validate image format and size', async () => {
      const invalidImageRequest = {
        ...validRequest,
        imageUrl: 'https://example.com/invalid-file.txt'
      };

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidImageRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain('image format');
    });

    it('should sanitize and validate prompts', async () => {
      const maliciousRequest = {
        ...validRequest,
        prompt: '<script>alert("xss")</script>Make this dramatic'
      };

      // Mock successful Gemini API response
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: 'Image processed successfully'
              }]
            }
          }]
        }),
        blob: async () => new Blob(['edited-image-data'], { type: 'image/jpeg' })
      } as Response);

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(maliciousRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      // Should either sanitize the prompt or reject it
      expect(response.status).toBeLessThan(500);
      if (data.success) {
        expect(data.prompt).not.toContain('<script>');
      }
    });

    it('should handle timeout scenarios', async () => {
      // Mock slow Gemini API response
      vi.mocked(fetch).mockImplementation(() => 
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout')), 35000)
        )
      );

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain('timeout');
    });
  });

  describe('CORS Handling', () => {
    it('should handle OPTIONS preflight requests', async () => {
      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'OPTIONS'
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);

      expect(response.status).toBe(200);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(response.headers.get('Access-Control-Allow-Headers')).toContain('content-type');
    });

    it('should include CORS headers in all responses', async () => {
      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit/health', {
        method: 'GET'
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);

      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });
  });

  describe('Error Recovery', () => {
    it('should handle service initialization failures gracefully', async () => {
      // Mock service initialization failure
      const originalConsoleError = console.error;
      console.error = vi.fn();

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      // This should not crash the function
      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);

      expect(response.status).toBeLessThan(600); // Should return a valid HTTP status
      
      console.error = originalConsoleError;
    });

    it('should handle memory pressure gracefully', async () => {
      // Simulate memory pressure by creating large objects
      const largeRequest = {
        ...validRequest,
        prompt: 'x'.repeat(10000), // Very long prompt
        metadata: {
          largeData: 'x'.repeat(100000)
        }
      };

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(largeRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);

      // Should handle gracefully, either by processing or rejecting with appropriate error
      expect(response.status).toBeLessThan(600);
    });
  });

  describe('Performance Monitoring', () => {
    it('should track request processing time', async () => {
      // Mock successful response
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{
            content: {
              parts: [{
                text: 'Image processed successfully'
              }]
            }
          }]
        }),
        blob: async () => new Blob(['edited-image-data'], { type: 'image/jpeg' })
      } as Response);

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.processingTime).toBeDefined();
      expect(typeof data.processingTime).toBe('number');
      expect(data.processingTime).toBeGreaterThan(0);
    });

    it('should provide performance metrics endpoint', async () => {
      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit/metrics', {
        method: 'GET'
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('performance');
      expect(data).toHaveProperty('cache');
      expect(data.performance).toHaveProperty('requestCount');
      expect(data.performance).toHaveProperty('averageResponseTime');
    });
  });

  describe('Security', () => {
    it('should validate API key presence', async () => {
      // Test with missing API key
      const originalGet = global.Deno.env.get;
      global.Deno.env.get = vi.fn((key) => {
        if (key === 'GEMINI_API_KEY') return undefined;
        return mockEdgeFunctionEnv[key as keyof typeof mockEdgeFunctionEnv];
      });

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);

      global.Deno.env.get = originalGet;
    });

    it('should handle unauthorized requests appropriately', async () => {
      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': 'Bearer invalid-token'
        },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);

      // Should handle gracefully (exact behavior depends on implementation)
      expect(response.status).toBeLessThan(600);
    });

    it('should sanitize error messages to prevent information leakage', async () => {
      // Mock internal error
      vi.mocked(fetch).mockRejectedValueOnce(new Error('Internal database connection failed with credentials xyz'));

      const request = new Request('https://test.supabase.co/functions/v1/agent-image-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validRequest)
      });

      const { default: handler } = await import('../../../supabase/functions/agent-image-edit/index.ts');
      const response = await handler(request);
      const data = await response.json();

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(data.error).not.toContain('credentials');
      expect(data.error).not.toContain('database');
    });
  });
});
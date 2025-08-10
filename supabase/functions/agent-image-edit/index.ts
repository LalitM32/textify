import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { corsHeaders } from '../_shared/cors.ts'
import { AgentRequest, AgentResponse, HealthCheckResponse } from './types.ts'
import { logRequest, logError } from './utils.ts'
import { AgentService } from './agent-service.ts'
import { 
  initializePerformanceOptimizations,
  edgeCache,
  performanceMonitor,
  withPerformanceOptimization
} from './performance-optimizer.ts'

// Initialize performance optimizations on cold start
let initialized = false;

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Initialize performance optimizations on first request
  if (!initialized) {
    try {
      await initializePerformanceOptimizations();
      initialized = true;
    } catch (error) {
      logError(error, 'Performance optimization initialization');
    }
  }

  // Initialize agent service
  let agentService: AgentService;
  
  try {
    agentService = new AgentService();
  } catch (error) {
    logError(error, 'Agent service initialization');
    
    const errorResponse: AgentResponse = {
      success: false,
      originalImageUrl: '',
      prompt: '',
      error: 'Service initialization failed. Please check configuration.'
    }

    return new Response(
      JSON.stringify(errorResponse),
      {
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
        status: 500
      }
    )
  }

  try {
    const url = new URL(req.url)
    const path = url.pathname
    
    // Log the request
    logRequest(req.method, path)

    // Health check endpoint
    if (path === '/health' || path === '/agent-image-edit/health') {
      const serviceHealth = await agentService.healthCheck();
      
      const healthResponse: HealthCheckResponse = {
        status: serviceHealth.status === 'healthy' ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        service: 'agent-image-edit'
      }

      return new Response(
        JSON.stringify({
          ...healthResponse,
          details: serviceHealth.details
        }),
        {
          headers: { 
            ...corsHeaders, 
            'Content-Type': 'application/json' 
          },
          status: serviceHealth.status === 'healthy' ? 200 : 503
        }
      )
    }

    // Performance metrics endpoint
    if (path === '/metrics' || path === '/agent-image-edit/metrics') {
      const cacheStats = edgeCache.getStats();
      const performanceStats = performanceMonitor.getStats();
      
      const metricsResponse = {
        cache: cacheStats,
        performance: performanceStats,
        timestamp: new Date().toISOString(),
        uptime: Date.now() // Simplified uptime
      };

      return new Response(
        JSON.stringify(metricsResponse),
        {
          headers: { 
            ...corsHeaders, 
            'Content-Type': 'application/json' 
          },
          status: 200
        }
      )
    }

    // Main agent processing endpoint
    if (req.method === 'POST' && (path === '/' || path === '/agent-image-edit')) {
      const requestBody = await req.json() as AgentRequest
      
      // Log request details
      logRequest(req.method, path, requestBody.userId, requestBody.sessionId)

      // Set default mode if not provided
      if (!requestBody.mode) {
        requestBody.mode = 'creative';
      }

      // Generate request ID for performance tracking
      const requestId = requestBody.sessionId || `req_${Date.now()}_${Math.random().toString(36).substring(2)}`;

      // Check cache first
      const cachedResponse = edgeCache.get(requestBody);
      if (cachedResponse) {
        console.log(`Cache hit for request ${requestId}`);
        
        // Add cache hit indicator
        cachedResponse.processingDetails = [
          ...(cachedResponse.processingDetails || []),
          'Response served from cache'
        ];
        
        return new Response(
          JSON.stringify(cachedResponse),
          {
            headers: { 
              ...corsHeaders, 
              'Content-Type': 'application/json',
              'X-Cache': 'HIT'
            },
            status: 200
          }
        );
      }

      // Process with performance monitoring
      const response = await withPerformanceOptimization(requestId, async () => {
        return await agentService.processImageEdit(requestBody);
      });

      // Cache successful responses
      if (response.success) {
        edgeCache.set(requestBody, response);
      }

      return new Response(
        JSON.stringify(response),
        {
          headers: { 
            ...corsHeaders, 
            'Content-Type': 'application/json',
            'X-Cache': 'MISS'
          },
          status: response.success ? 200 : 400
        }
      )
    }

    // Handle unsupported methods/paths
    return new Response(
      JSON.stringify({ error: 'Method not allowed or path not found' }),
      {
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
        status: 405
      }
    )

  } catch (error) {
    logError(error, 'Edge function handler')
    
    const errorResponse: AgentResponse = {
      success: false,
      originalImageUrl: '',
      prompt: '',
      error: 'Internal server error occurred while processing request'
    }

    return new Response(
      JSON.stringify(errorResponse),
      {
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
        status: 500
      }
    )
  }
})
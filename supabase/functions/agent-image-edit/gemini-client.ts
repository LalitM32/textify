import { GeminiRequest, GeminiResponse, AgentError, AgentErrorType } from './types.ts';
import { CONFIG } from './config.ts';
import { createError, logError, measureExecutionTime } from './utils.ts';

export class GeminiClient {
  private apiKey: string;
  private apiUrl: string;
  private maxRetries: number;

  constructor() {
    this.apiKey = CONFIG.GEMINI_API_KEY || '';
    this.apiUrl = CONFIG.GEMINI_API_URL;
    this.maxRetries = CONFIG.MAX_RETRIES;

    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
  }

  async generateContent(request: GeminiRequest): Promise<GeminiResponse> {
    const { result, executionTime } = await measureExecutionTime(async () => {
      return await this.makeRequestWithRetry(request);
    });

    console.log(`Gemini API request completed in ${executionTime}ms`);
    return result;
  }

  private async makeRequestWithRetry(request: GeminiRequest, attempt: number = 1): Promise<GeminiResponse> {
    try {
      const response = await this.makeRequest(request);
      return response;
    } catch (error) {
      if (attempt < this.maxRetries && this.isRetryableError(error)) {
        const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
        console.log(`Retrying Gemini API request (attempt ${attempt + 1}/${this.maxRetries}) after ${delay}ms`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.makeRequestWithRetry(request, attempt + 1);
      }
      throw error;
    }
  }

  private async makeRequest(request: GeminiRequest): Promise<GeminiResponse> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT);

    try {
      const response = await fetch(`${this.apiUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        await this.handleApiError(response);
      }

      const data = await response.json() as GeminiResponse;
      
      if (!data.candidates || data.candidates.length === 0) {
        throw createError(
          AgentErrorType.API_ERROR,
          'No candidates returned from Gemini API',
          'The API response did not contain any generated content',
          false
        );
      }

      return data;
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error.name === 'AbortError') {
        throw createError(
          AgentErrorType.NETWORK_ERROR,
          'Request timeout',
          `Request exceeded ${CONFIG.REQUEST_TIMEOUT}ms timeout`,
          true
        );
      }

      if (error instanceof AgentError) {
        throw error;
      }

      logError(error, 'Gemini API request');
      throw createError(
        AgentErrorType.NETWORK_ERROR,
        'Network error occurred',
        error.message,
        true
      );
    }
  }

  private async handleApiError(response: Response): Promise<never> {
    let errorDetails = '';
    
    try {
      const errorData = await response.json();
      errorDetails = errorData.error?.message || JSON.stringify(errorData);
    } catch {
      errorDetails = `HTTP ${response.status} ${response.statusText}`;
    }

    switch (response.status) {
      case 400:
        throw createError(
          AgentErrorType.VALIDATION_ERROR,
          'Invalid request to Gemini API',
          errorDetails,
          false
        );
      case 401:
        throw createError(
          AgentErrorType.API_ERROR,
          'Authentication failed with Gemini API',
          'Invalid or missing API key',
          false
        );
      case 403:
        throw createError(
          AgentErrorType.API_ERROR,
          'Access forbidden to Gemini API',
          errorDetails,
          false
        );
      case 429:
        throw createError(
          AgentErrorType.RATE_LIMIT_ERROR,
          'Rate limit exceeded',
          'Too many requests to Gemini API',
          true
        );
      case 500:
      case 502:
      case 503:
      case 504:
        throw createError(
          AgentErrorType.API_ERROR,
          'Gemini API server error',
          errorDetails,
          true
        );
      default:
        throw createError(
          AgentErrorType.API_ERROR,
          `Gemini API error: ${response.status}`,
          errorDetails,
          response.status >= 500
        );
    }
  }

  private isRetryableError(error: unknown): boolean {
    if (error instanceof AgentError) {
      return error.retryable;
    }
    return false;
  }
}
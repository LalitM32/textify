// Core types for agent image editing functionality

export type EditMode = 'creative' | 'precision';

export interface AgentRequest {
  imageUrl: string;           // Base64 or storage URL
  prompt: string;             // User's editing instruction
  mode: EditMode;             // Editing mode
  userId?: string;            // For authentication
  sessionId?: string;         // For tracking
}

export interface AgentResponse {
  success: boolean;
  editedImageUrl?: string;    // URL to edited image
  originalImageUrl: string;   // Reference to original
  prompt: string;             // Echo of user prompt
  processingDetails?: string[]; // Steps taken by AI
  error?: string;             // Error message if failed
  processingTime?: number;    // Performance metrics
}

export interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  version: string;
  service: 'agent-image-edit';
  details?: string[];
}

export interface ModeConfig {
  systemPrompt: string;
  maxTokens: number;
  temperature: number;
  examples: string[];
}

export enum AgentErrorType {
  NETWORK_ERROR = 'network_error',
  API_ERROR = 'api_error',
  VALIDATION_ERROR = 'validation_error',
  PROCESSING_ERROR = 'processing_error',
  RATE_LIMIT_ERROR = 'rate_limit_error'
}

export interface AgentError {
  type: AgentErrorType;
  message: string;
  details?: string;
  retryable: boolean;
}

// Gemini API related types
export interface GeminiRequest {
  contents: Array<{
    parts: Array<{
      text?: string;
      inline_data?: {
        mime_type: string;
        data: string;
      };
    }>;
  }>;
  generationConfig?: {
    temperature?: number;
    topK?: number;
    topP?: number;
    maxOutputTokens?: number;
  };
}

export interface GeminiResponse {
  candidates: Array<{
    content: {
      parts: Array<{
        text?: string;
        inline_data?: {
          mime_type: string;
          data: string;
        };
      }>;
    };
    finishReason: string;
  }>;
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}
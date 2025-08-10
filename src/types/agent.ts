/**
 * Type definitions for agent-based image processing
 */

/**
 * Edit modes for agent processing
 */
export type EditMode = 'creative' | 'precision';

/**
 * Agent request interface matching edge function contract
 */
export interface AgentRequest {
  imageUrl: string;
  prompt: string;
  mode: EditMode;
  userId?: string;
  sessionId?: string;
}

/**
 * Agent response interface matching edge function contract
 */
export interface AgentResponse {
  success: boolean;
  editedImageUrl?: string;
  originalImageUrl: string;
  prompt: string;
  processingDetails?: string[];
  error?: string;
  processingTime?: number;
}

/**
 * Error types for agent processing
 */
export enum AgentErrorType {
  NETWORK_ERROR = 'network_error',
  API_ERROR = 'api_error',
  VALIDATION_ERROR = 'validation_error',
  PROCESSING_ERROR = 'processing_error',
  RATE_LIMIT_ERROR = 'rate_limit_error',
  UPLOAD_ERROR = 'upload_error',
  STORAGE_ERROR = 'storage_error'
}

/**
 * Structured error for agent operations
 */
export interface AgentError extends Error {
  type: AgentErrorType;
  originalError?: Error;
  userMessage: string;
  technicalDetails?: string;
  retryable: boolean;
}

/**
 * Configuration for retry logic
 */
export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}

/**
 * Image processing status
 */
export enum ProcessingStatus {
  IDLE = 'idle',
  UPLOADING = 'uploading',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

/**
 * Agent session information
 */
export interface AgentSession {
  id: string;
  startTime: Date;
  mode: EditMode;
  originalImageUrl?: string;
  editHistory: AgentEdit[];
}

/**
 * Individual edit in agent session
 */
export interface AgentEdit {
  id: string;
  timestamp: Date;
  prompt: string;
  mode: EditMode;
  originalImageUrl: string;
  editedImageUrl?: string;
  processingDetails?: string[];
  processingTime?: number;
  success: boolean;
  error?: string;
}

/**
 * Agent processing metrics
 */
export interface ProcessingMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageProcessingTime: number;
  totalProcessingTime: number;
  cacheHitRate?: number;
  compressionRatio?: number;
  queueWaitTime?: number;
}

/**
 * Performance optimization metrics
 */
export interface PerformanceOptimizationMetrics {
  imageCompressionSavings: number; // Bytes saved through compression
  cacheHits: number;
  cacheMisses: number;
  queuedRequests: number;
  averageQueueTime: number;
  rateLimitHits: number;
  coldStartTime?: number;
}

/**
 * Image metadata
 */
export interface ImageMetadata {
  width: number;
  height: number;
  size: number;
  type: string;
  lastModified: number;
}

/**
 * Upload progress information
 */
export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

/**
 * Agent service configuration
 */
export interface AgentServiceConfig {
  retryConfig?: RetryConfig;
  maxImageSize?: number;
  allowedImageTypes?: string[];
  compressionQuality?: number;
  maxImageDimensions?: {
    width: number;
    height: number;
  };
  enableCaching?: boolean;
  enableCompression?: boolean;
  enableQueueing?: boolean;
  performanceMonitoring?: boolean;
}

/**
 * Mode-specific configuration
 */
export interface ModeConfig {
  systemPrompt: string;
  maxTokens: number;
  temperature: number;
  examples: string[];
  description: string;
  capabilities: string[];
}

/**
 * Agent capabilities by mode
 */
export const AGENT_CAPABILITIES: Record<EditMode, ModeConfig> = {
  creative: {
    systemPrompt: 'Creative image enhancement and artistic modifications',
    maxTokens: 1000,
    temperature: 0.8,
    examples: [
      'Make this sunset more dramatic',
      'Add a vintage film look',
      'Create a moody atmosphere'
    ],
    description: 'Chat about ideas, then let\'s create. Experiment with styles and effects.',
    capabilities: [
      'Style and mood adjustments',
      'Color grading and temperature changes',
      'Lighting and atmosphere enhancement',
      'Artistic effects and filters',
      'Creative composition improvements'
    ]
  },
  precision: {
    systemPrompt: 'Precise technical image editing and corrections',
    maxTokens: 800,
    temperature: 0.3,
    examples: [
      'Remove the person in the background',
      'Fix the lighting on the subject',
      'Correct the color balance'
    ],
    description: 'Give specific instructions for a targeted result. Perfect for detailed retouching.',
    capabilities: [
      'Object removal and content-aware fill',
      'Blemish and imperfection correction',
      'Precise color and exposure adjustments',
      'Background replacement or modification',
      'Technical corrections and cleanup'
    ]
  }
};

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  error?: string;
  warnings?: string[];
}

/**
 * Storage bucket configuration
 */
export interface StorageConfig {
  bucketName: string;
  folder: string;
  cacheControl: string;
  upsert: boolean;
}

/**
 * Default storage configuration
 */
export const DEFAULT_STORAGE_CONFIG: StorageConfig = {
  bucketName: 'images',
  folder: 'agent-images',
  cacheControl: '3600',
  upsert: false
};
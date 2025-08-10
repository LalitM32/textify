import { useState, useCallback } from 'react';
import { AgentService } from '@/lib/agentService';
import { AgentResponse, AgentError, EditMode } from '@/types/agent';

/**
 * Processing state for agent operations
 */
export interface AgentProcessingState {
  isProcessing: boolean;
  progress?: string;
  error?: AgentError;
  response?: AgentResponse;
}

/**
 * Hook for using AgentService in React components
 */
export function useAgentService() {
  const [state, setState] = useState<AgentProcessingState>({
    isProcessing: false
  });

  const agentService = AgentService.getInstance();

  /**
   * Process image with AI
   */
  const processImage = useCallback(async (
    image: File,
    prompt: string,
    mode: EditMode = 'creative'
  ): Promise<AgentResponse | null> => {
    setState({
      isProcessing: true,
      progress: 'Uploading image...',
      error: undefined,
      response: undefined
    });

    try {
      // Update progress
      setState(prev => ({
        ...prev,
        progress: 'Processing with AI...'
      }));

      const response = await agentService.processImageWithPrompt(image, prompt, mode);

      setState({
        isProcessing: false,
        response,
        error: undefined
      });

      // Handle successful response
      agentService.handleAgentResponse(response);

      return response;
    } catch (error) {
      const agentError = error as AgentError;
      
      setState({
        isProcessing: false,
        error: agentError,
        response: undefined
      });

      // Handle error
      agentService.handleAgentError(agentError);

      return null;
    }
  }, [agentService]);

  /**
   * Upload image to storage
   */
  const uploadImage = useCallback(async (image: File): Promise<string | null> => {
    setState({
      isProcessing: true,
      progress: 'Uploading image...',
      error: undefined,
      response: undefined
    });

    try {
      const imageUrl = await agentService.uploadImageToStorage(image);

      setState({
        isProcessing: false,
        error: undefined
      });

      return imageUrl;
    } catch (error) {
      const agentError = error as AgentError;
      
      setState({
        isProcessing: false,
        error: agentError
      });

      agentService.handleAgentError(agentError);
      return null;
    }
  }, [agentService]);

  /**
   * Clear current state
   */
  const clearState = useCallback(() => {
    setState({
      isProcessing: false,
      error: undefined,
      response: undefined
    });
  }, []);

  /**
   * Retry last operation if error is retryable
   */
  const retry = useCallback(async (
    image: File,
    prompt: string,
    mode: EditMode = 'creative'
  ): Promise<AgentResponse | null> => {
    if (state.error && state.error.retryable) {
      return processImage(image, prompt, mode);
    }
    return null;
  }, [state.error, processImage]);

  /**
   * Clean up uploaded image
   */
  const cleanupImage = useCallback(async (imageUrl: string): Promise<void> => {
    try {
      await agentService.cleanupImage(imageUrl);
    } catch (error) {
      console.warn('Failed to cleanup image:', error);
    }
  }, [agentService]);

  return {
    // State
    isProcessing: state.isProcessing,
    progress: state.progress,
    error: state.error,
    response: state.response,
    
    // Actions
    processImage,
    uploadImage,
    clearState,
    retry,
    cleanupImage,
    
    // Utilities
    canRetry: state.error?.retryable ?? false
  };
}
import { AgentRequest, AgentResponse, AgentError, AgentErrorType } from './types.ts';
import { GeminiClient } from './gemini-client.ts';
import { ImageProcessor } from './image-processor.ts';
import { PromptBuilder } from './prompt-builder.ts';
import { validateEditMode } from './config.ts';
import { createError, sanitizePrompt, measureExecutionTime, logError } from './utils.ts';

export class AgentService {
  private geminiClient: GeminiClient;
  private imageProcessor: ImageProcessor;
  private promptBuilder: PromptBuilder;

  constructor() {
    this.geminiClient = new GeminiClient();
    this.imageProcessor = new ImageProcessor();
    this.promptBuilder = new PromptBuilder();
  }

  /**
   * Main method to process an image editing request
   */
  async processImageEdit(request: AgentRequest): Promise<AgentResponse> {
    const startTime = performance.now();
    const processingDetails: string[] = [];

    try {
      // Validate request
      this.validateRequest(request);
      processingDetails.push('Request validation completed');

      // Sanitize and enhance prompt
      const sanitizedPrompt = sanitizePrompt(request.prompt);
      const enhancedPrompt = this.promptBuilder.enhancePrompt(sanitizedPrompt, request.mode);
      processingDetails.push(`Prompt processed: "${enhancedPrompt}"`);

      // Validate prompt for mode
      const promptValidation = this.promptBuilder.validatePromptForMode(enhancedPrompt, request.mode);
      if (promptValidation.suggestion) {
        processingDetails.push(`Suggestion: ${promptValidation.suggestion}`);
      }

      // Process image
      const processedImage = await this.imageProcessor.processImage(request.imageUrl);
      processingDetails.push(`Image processed: ${processedImage.mimeType}, ${Math.round(processedImage.size / 1024)}KB`);

      // Validate image quality
      await this.imageProcessor.validateImageQuality(processedImage.base64Data, processedImage.mimeType);
      processingDetails.push('Image quality validation passed');

      // Build Gemini request
      const geminiRequest = this.promptBuilder.buildGeminiRequest(
        enhancedPrompt,
        request.mode,
        processedImage
      );
      processingDetails.push(`Gemini request built for ${request.mode} mode`);

      // Call Gemini API
      const { result: geminiResponse, executionTime: apiTime } = await measureExecutionTime(async () => {
        return await this.geminiClient.generateContent(geminiRequest);
      });
      processingDetails.push(`Gemini API call completed in ${apiTime}ms`);

      // Extract edited image from response
      const editedImageData = this.extractEditedImage(geminiResponse);
      processingDetails.push('Edited image extracted from API response');

      // Create storage URL for edited image (placeholder - would integrate with Supabase Storage)
      const editedImageUrl = this.createEditedImageUrl(editedImageData, processedImage.mimeType);
      processingDetails.push('Edited image URL created');

      const totalTime = Math.round(performance.now() - startTime);

      return {
        success: true,
        editedImageUrl,
        originalImageUrl: request.imageUrl,
        prompt: enhancedPrompt,
        processingDetails,
        processingTime: totalTime
      };

    } catch (error) {
      const totalTime = Math.round(performance.now() - startTime);
      processingDetails.push(`Error occurred after ${totalTime}ms`);

      if (error instanceof AgentError) {
        logError(error, 'Agent service');
        return {
          success: false,
          originalImageUrl: request.imageUrl,
          prompt: request.prompt,
          error: error.message,
          processingDetails,
          processingTime: totalTime
        };
      }

      logError(error, 'Agent service - unexpected error');
      return {
        success: false,
        originalImageUrl: request.imageUrl,
        prompt: request.prompt,
        error: 'An unexpected error occurred while processing your request',
        processingDetails,
        processingTime: totalTime
      };
    }
  }

  /**
   * Validate the incoming request
   */
  private validateRequest(request: AgentRequest): void {
    if (!request.imageUrl || typeof request.imageUrl !== 'string') {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Invalid or missing imageUrl',
        'imageUrl must be a non-empty string',
        false
      );
    }

    if (!request.prompt || typeof request.prompt !== 'string') {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Invalid or missing prompt',
        'prompt must be a non-empty string',
        false
      );
    }

    if (!request.mode || !validateEditMode(request.mode)) {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Invalid edit mode',
        'mode must be either "creative" or "precision"',
        false
      );
    }

    if (request.prompt.length > 1000) {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Prompt too long',
        'Prompt must be 1000 characters or less',
        false
      );
    }
  }

  /**
   * Extract edited image from Gemini API response
   */
  private extractEditedImage(geminiResponse: any): string {
    try {
      const candidate = geminiResponse.candidates?.[0];
      if (!candidate) {
        throw new Error('No candidate found in response');
      }

      const content = candidate.content;
      if (!content || !content.parts) {
        throw new Error('No content parts found in response');
      }

      // Look for inline_data in the response parts
      for (const part of content.parts) {
        if (part.inline_data && part.inline_data.data) {
          return part.inline_data.data;
        }
      }

      // If no inline_data found, check if there's text that might contain base64
      for (const part of content.parts) {
        if (part.text) {
          // Try to extract base64 data from text response
          const base64Match = part.text.match(/data:image\/[^;]+;base64,([A-Za-z0-9+/=]+)/);
          if (base64Match) {
            return base64Match[1];
          }
        }
      }

      throw new Error('No image data found in API response');

    } catch (error) {
      logError(error, 'Extract edited image');
      throw createError(
        AgentErrorType.PROCESSING_ERROR,
        'Failed to extract edited image from API response',
        error.message,
        false
      );
    }
  }

  /**
   * Create a data URL for the edited image
   * In production, this would upload to Supabase Storage and return a URL
   */
  private createEditedImageUrl(base64Data: string, mimeType: string): string {
    // For now, return as data URL
    // In production, you would:
    // 1. Upload base64Data to Supabase Storage
    // 2. Return the public URL
    return `data:${mimeType};base64,${base64Data}`;
  }

  /**
   * Health check method
   */
  async healthCheck(): Promise<{ status: string; details: string[] }> {
    const details: string[] = [];
    
    try {
      // Check if Gemini client is properly configured
      if (!this.geminiClient) {
        throw new Error('Gemini client not initialized');
      }
      details.push('Gemini client initialized');

      // Check if required environment variables are set
      if (!Deno.env.get('GEMINI_API_KEY')) {
        throw new Error('GEMINI_API_KEY not configured');
      }
      details.push('API key configured');

      details.push('All components healthy');
      return { status: 'healthy', details };

    } catch (error) {
      details.push(`Health check failed: ${error.message}`);
      return { status: 'unhealthy', details };
    }
  }
}
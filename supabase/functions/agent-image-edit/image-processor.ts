import { AgentError, AgentErrorType } from './types.ts';
import { CONFIG, validateImageFormat, validateImageSize } from './config.ts';
import { 
  createError, 
  isBase64DataUrl, 
  extractMimeTypeFromDataUrl, 
  extractBase64FromDataUrl,
  isValidUrl,
  logError 
} from './utils.ts';

export interface ProcessedImage {
  mimeType: string;
  base64Data: string;
  size: number;
}

export class ImageProcessor {
  
  /**
   * Process and validate an image from URL or base64 data URL
   */
  async processImage(imageUrl: string): Promise<ProcessedImage> {
    try {
      if (isBase64DataUrl(imageUrl)) {
        return this.processBase64Image(imageUrl);
      } else if (isValidUrl(imageUrl)) {
        return await this.processUrlImage(imageUrl);
      } else {
        throw createError(
          AgentErrorType.VALIDATION_ERROR,
          'Invalid image URL format',
          'Image URL must be a valid HTTP URL or base64 data URL',
          false
        );
      }
    } catch (error) {
      if (error instanceof AgentError) {
        throw error;
      }
      
      logError(error, 'Image processing');
      throw createError(
        AgentErrorType.PROCESSING_ERROR,
        'Failed to process image',
        error.message,
        false
      );
    }
  }

  /**
   * Process base64 data URL image
   */
  private processBase64Image(dataUrl: string): ProcessedImage {
    const mimeType = extractMimeTypeFromDataUrl(dataUrl);
    if (!mimeType) {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Invalid data URL format',
        'Could not extract MIME type from data URL',
        false
      );
    }

    if (!validateImageFormat(mimeType)) {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Unsupported image format',
        `Supported formats: ${CONFIG.SUPPORTED_FORMATS.join(', ')}`,
        false
      );
    }

    const base64Data = extractBase64FromDataUrl(dataUrl);
    if (!base64Data) {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Invalid base64 data',
        'Could not extract base64 data from data URL',
        false
      );
    }

    // Estimate size from base64 data (base64 is ~33% larger than binary)
    const estimatedSize = (base64Data.length * 3) / 4;
    
    if (!validateImageSize(estimatedSize)) {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Image too large',
        `Maximum size: ${CONFIG.MAX_IMAGE_SIZE / (1024 * 1024)}MB`,
        false
      );
    }

    return {
      mimeType,
      base64Data,
      size: estimatedSize
    };
  }

  /**
   * Process image from HTTP URL
   */
  private async processUrlImage(imageUrl: string): Promise<ProcessedImage> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT);

    try {
      const response = await fetch(imageUrl, {
        method: 'GET',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw createError(
          AgentErrorType.NETWORK_ERROR,
          'Failed to fetch image',
          `HTTP ${response.status}: ${response.statusText}`,
          response.status >= 500
        );
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !validateImageFormat(contentType)) {
        throw createError(
          AgentErrorType.VALIDATION_ERROR,
          'Unsupported image format',
          `Received: ${contentType}, Supported: ${CONFIG.SUPPORTED_FORMATS.join(', ')}`,
          false
        );
      }

      const contentLength = response.headers.get('content-length');
      if (contentLength && !validateImageSize(parseInt(contentLength))) {
        throw createError(
          AgentErrorType.VALIDATION_ERROR,
          'Image too large',
          `Size: ${contentLength} bytes, Maximum: ${CONFIG.MAX_IMAGE_SIZE} bytes`,
          false
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      
      if (!validateImageSize(arrayBuffer.byteLength)) {
        throw createError(
          AgentErrorType.VALIDATION_ERROR,
          'Image too large',
          `Size: ${arrayBuffer.byteLength} bytes, Maximum: ${CONFIG.MAX_IMAGE_SIZE} bytes`,
          false
        );
      }

      // Convert to base64
      const uint8Array = new Uint8Array(arrayBuffer);
      const base64Data = this.arrayBufferToBase64(uint8Array);

      return {
        mimeType: contentType,
        base64Data,
        size: arrayBuffer.byteLength
      };

    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error.name === 'AbortError') {
        throw createError(
          AgentErrorType.NETWORK_ERROR,
          'Image fetch timeout',
          `Request exceeded ${CONFIG.REQUEST_TIMEOUT}ms timeout`,
          true
        );
      }

      if (error instanceof AgentError) {
        throw error;
      }

      throw createError(
        AgentErrorType.NETWORK_ERROR,
        'Network error while fetching image',
        error.message,
        true
      );
    }
  }

  /**
   * Convert ArrayBuffer to base64 string
   */
  private arrayBufferToBase64(buffer: Uint8Array): string {
    let binary = '';
    const len = buffer.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(buffer[i]);
    }
    return btoa(binary);
  }

  /**
   * Validate image dimensions and quality
   */
  async validateImageQuality(base64Data: string, mimeType: string): Promise<void> {
    // For now, we'll do basic validation
    // In a production environment, you might want to decode the image
    // and check dimensions, but that requires additional libraries
    
    if (base64Data.length === 0) {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Empty image data',
        'Image data is empty or corrupted',
        false
      );
    }

    // Basic base64 validation
    try {
      atob(base64Data);
    } catch {
      throw createError(
        AgentErrorType.VALIDATION_ERROR,
        'Invalid base64 encoding',
        'Image data is not properly base64 encoded',
        false
      );
    }
  }

  /**
   * Create a Gemini-compatible image part for the API request
   */
  createImagePart(processedImage: ProcessedImage) {
    return {
      inline_data: {
        mime_type: processedImage.mimeType,
        data: processedImage.base64Data
      }
    };
  }
}
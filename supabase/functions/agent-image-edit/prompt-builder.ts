import { EditMode, GeminiRequest } from './types.ts';
import { EDIT_MODE_CONFIGS } from './config.ts';
import { ProcessedImage } from './image-processor.ts';

export class PromptBuilder {
  
  /**
   * Build a complete Gemini API request with system prompt and user image
   */
  buildGeminiRequest(
    userPrompt: string, 
    mode: EditMode, 
    processedImage: ProcessedImage
  ): GeminiRequest {
    const modeConfig = EDIT_MODE_CONFIGS[mode];
    
    if (!modeConfig) {
      throw new Error(`Invalid edit mode: ${mode}`);
    }

    // Replace placeholder in system prompt with user's actual request
    const systemPrompt = modeConfig.systemPrompt.replace('{user_prompt}', userPrompt);

    const request: GeminiRequest = {
      contents: [
        {
          parts: [
            {
              text: systemPrompt
            },
            {
              inline_data: {
                mime_type: processedImage.mimeType,
                data: processedImage.base64Data
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: modeConfig.temperature,
        maxOutputTokens: modeConfig.maxTokens,
        topK: mode === 'creative' ? 40 : 20,
        topP: mode === 'creative' ? 0.95 : 0.8
      }
    };

    return request;
  }

  /**
   * Extract processing details from the user prompt for logging
   */
  extractProcessingDetails(userPrompt: string, mode: EditMode): string[] {
    const details = [
      `Mode: ${mode}`,
      `Prompt: "${userPrompt}"`,
      `Temperature: ${EDIT_MODE_CONFIGS[mode].temperature}`,
      `Max tokens: ${EDIT_MODE_CONFIGS[mode].maxTokens}`
    ];

    // Add mode-specific details
    if (mode === 'creative') {
      details.push('Focus: Artistic enhancement and creative effects');
    } else {
      details.push('Focus: Precise technical corrections');
    }

    return details;
  }

  /**
   * Validate that the prompt is appropriate for the selected mode
   */
  validatePromptForMode(userPrompt: string, mode: EditMode): { valid: boolean; suggestion?: string } {
    const prompt = userPrompt.toLowerCase();
    
    if (mode === 'creative') {
      // Creative mode should focus on artistic enhancements
      const creativeKeywords = [
        'style', 'mood', 'artistic', 'cinematic', 'vintage', 'dramatic',
        'atmosphere', 'enhance', 'beautiful', 'aesthetic', 'filter',
        'color grade', 'lighting', 'dreamy', 'ethereal'
      ];
      
      const hasCreativeKeywords = creativeKeywords.some(keyword => 
        prompt.includes(keyword)
      );
      
      // Check for precision-type requests in creative mode
      const precisionKeywords = ['remove', 'delete', 'fix', 'correct', 'clean up'];
      const hasPrecisionKeywords = precisionKeywords.some(keyword => 
        prompt.includes(keyword)
      );
      
      if (hasPrecisionKeywords && !hasCreativeKeywords) {
        return {
          valid: true,
          suggestion: 'This request might work better in Precision mode for more accurate results.'
        };
      }
      
    } else if (mode === 'precision') {
      // Precision mode should focus on specific corrections
      const precisionKeywords = [
        'remove', 'delete', 'fix', 'correct', 'clean', 'repair',
        'adjust', 'replace', 'crop', 'straighten', 'sharpen'
      ];
      
      const hasPrecisionKeywords = precisionKeywords.some(keyword => 
        prompt.includes(keyword)
      );
      
      // Check for creative-type requests in precision mode
      const creativeKeywords = ['style', 'artistic', 'mood', 'cinematic', 'vintage'];
      const hasCreativeKeywords = creativeKeywords.some(keyword => 
        prompt.includes(keyword)
      );
      
      if (hasCreativeKeywords && !hasPrecisionKeywords) {
        return {
          valid: true,
          suggestion: 'This request might work better in Creative mode for artistic enhancements.'
        };
      }
    }

    return { valid: true };
  }

  /**
   * Enhance user prompt with additional context if needed
   */
  enhancePrompt(userPrompt: string, mode: EditMode): string {
    let enhancedPrompt = userPrompt.trim();

    // Add mode-specific context
    if (mode === 'creative') {
      // Encourage artistic language for creative mode
      if (!enhancedPrompt.includes('artistic') && !enhancedPrompt.includes('creative')) {
        enhancedPrompt += ' (apply creative and artistic enhancements)';
      }
    } else {
      // Encourage precision language for precision mode
      if (!enhancedPrompt.includes('precise') && !enhancedPrompt.includes('exact')) {
        enhancedPrompt += ' (make precise, targeted changes only)';
      }
    }

    return enhancedPrompt;
  }
}
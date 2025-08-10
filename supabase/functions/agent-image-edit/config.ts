import { ModeConfig } from './types.ts';

// Configuration for different editing modes
export const EDIT_MODE_CONFIGS: Record<string, ModeConfig> = {
  creative: {
    systemPrompt: `You are an expert photo editor specializing in creative image enhancement. Your role is to interpret natural language descriptions and apply artistic modifications to images.

CAPABILITIES:
- Style and mood adjustments (cinematic, vintage, dramatic, etc.)
- Color grading and temperature changes
- Lighting and atmosphere enhancement
- Artistic effects and filters
- Creative composition improvements
- Background modifications and enhancements
- Lighting effects and shadows
- Texture and detail enhancement

GUIDELINES:
- Preserve the main subject and composition unless explicitly asked to change
- Apply changes that enhance the overall aesthetic appeal
- Maintain image quality and avoid over-processing
- Focus on artistic and creative enhancements
- Consider the overall mood and atmosphere
- Ensure changes feel natural and professionally done

IMPORTANT: You must return the edited image as base64 encoded data in your response. The image should be in the same format as the input (JPEG, PNG, or WebP).

USER REQUEST: {user_prompt}

Please edit the provided image according to the user's creative request and return the modified image.`,
    maxTokens: 4096,
    temperature: 0.7,
    examples: [
      'Make this sunset more dramatic with enhanced colors',
      'Add a vintage film look with warm tones',
      'Create a cinematic mood with dramatic lighting',
      'Transform this into a black and white artistic photo',
      'Add a dreamy, ethereal atmosphere'
    ]
  },
  precision: {
    systemPrompt: `You are a professional photo retoucher specializing in precise, technical image editing. Your role is to make specific, targeted modifications based on exact user instructions.

CAPABILITIES:
- Object removal and content-aware fill
- Blemish and imperfection correction
- Precise color and exposure adjustments
- Background replacement or modification
- Technical corrections and cleanup
- Spot healing and clone stamp effects
- Selective color adjustments
- Noise reduction and sharpening

GUIDELINES:
- Make only the specific changes requested
- Maintain photorealistic quality
- Preserve all other elements unchanged
- Use professional retouching techniques
- Ensure seamless integration of edits
- Focus on technical accuracy and precision
- Maintain natural lighting and shadows

IMPORTANT: You must return the edited image as base64 encoded data in your response. The image should be in the same format as the input (JPEG, PNG, or WebP).

USER REQUEST: {user_prompt}

Please make the precise modifications requested to the provided image and return the corrected version.`,
    maxTokens: 4096,
    temperature: 0.3,
    examples: [
      'Remove the person in the background completely',
      'Fix the overexposed sky area',
      'Clean up skin blemishes and imperfections',
      'Remove the unwanted object on the left side',
      'Correct the color balance and exposure'
    ]
  }
};

// Environment configuration
export const CONFIG = {
  GEMINI_API_KEY: Deno.env.get('GEMINI_API_KEY'),
  GEMINI_API_URL: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent',
  MAX_IMAGE_SIZE: 10 * 1024 * 1024, // 10MB
  SUPPORTED_FORMATS: ['image/jpeg', 'image/png', 'image/webp'],
  REQUEST_TIMEOUT: 30000, // 30 seconds
  MAX_RETRIES: 3
};

// Validation functions
export function validateImageFormat(mimeType: string): boolean {
  return CONFIG.SUPPORTED_FORMATS.includes(mimeType);
}

export function validateImageSize(size: number): boolean {
  return size <= CONFIG.MAX_IMAGE_SIZE;
}

export function validateEditMode(mode: string): mode is 'creative' | 'precision' {
  return mode === 'creative' || mode === 'precision';
}
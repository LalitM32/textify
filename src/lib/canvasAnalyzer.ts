/**
 * Canvas Analysis and Layer Detection for AI Agent Mode
 */

export interface LayerInfo {
  type: 'image' | 'text' | 'effect';
  id: string;
  description: string;
  properties: Record<string, any>;
  bounds?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface CanvasComposition {
  dimensions: {
    width: number;
    height: number;
  };
  layers: LayerInfo[];
  hasSubject: boolean;
  hasBackground: boolean;
  hasText: boolean;
  hasEffects: boolean;
  compositeImageUrl: string;
  suggestions: string[];
}

/**
 * Analyze the current canvas state and extract layer information
 */
export class CanvasAnalyzer {
  /**
   * Analyze the current editor state and create a composition description
   */
  static async analyzeComposition(
    currentImage: HTMLImageElement | null,
    processedCanvas: HTMLCanvasElement | null,
    textContent: string,
    textOptions: {
      fontSize: number;
      fontFamily: string;
      color: string;
      opacity: number;
      horizontalPosition: number;
      verticalPosition: number;
      rotation: number;
      blur: number;
      bold: boolean;
      italic: boolean;
      underline: boolean;
    },
    imageMask: ImageData | null
  ): Promise<CanvasComposition> {
    const layers: LayerInfo[] = [];
    const suggestions: string[] = [];

    // Analyze image layer
    if (currentImage && processedCanvas) {
      const hasSubject = imageMask !== null;
      
      layers.push({
        type: 'image',
        id: 'main-image',
        description: hasSubject 
          ? 'Main image with extracted subject (background removed)'
          : 'Main image with background',
        properties: {
          width: currentImage.naturalWidth,
          height: currentImage.naturalHeight,
          hasTransparency: hasSubject,
          processedWidth: processedCanvas.width,
          processedHeight: processedCanvas.height
        }
      });

      if (hasSubject) {
        layers.push({
          type: 'effect',
          id: 'background-removal',
          description: 'Background removal effect applied',
          properties: {
            maskApplied: true,
            subjectExtracted: true
          }
        });
        
        suggestions.push('Change the background to a different scene');
        suggestions.push('Add environmental effects behind the subject');
        suggestions.push('Create a studio-style background');
      } else {
        suggestions.push('Remove the background to isolate the subject');
        suggestions.push('Blur the background for depth of field effect');
      }
    }

    // Analyze text layer
    if (textContent && textContent.trim().length > 0) {
      const textStyle = [];
      if (textOptions.bold) textStyle.push('bold');
      if (textOptions.italic) textStyle.push('italic');
      if (textOptions.underline) textStyle.push('underlined');

      layers.push({
        type: 'text',
        id: 'main-text',
        description: `Text layer: "${textContent.length > 30 ? textContent.substring(0, 30) + '...' : textContent}"`,
        properties: {
          content: textContent,
          fontSize: textOptions.fontSize,
          fontFamily: textOptions.fontFamily,
          color: textOptions.color,
          opacity: textOptions.opacity,
          position: {
            horizontal: textOptions.horizontalPosition,
            vertical: textOptions.verticalPosition
          },
          rotation: textOptions.rotation,
          blur: textOptions.blur,
          style: textStyle.join(', ') || 'normal'
        },
        bounds: processedCanvas ? {
          x: (textOptions.horizontalPosition / 100) * processedCanvas.width,
          y: (textOptions.verticalPosition / 100) * processedCanvas.height,
          width: textContent.length * (textOptions.fontSize * 0.6), // Rough estimate
          height: textOptions.fontSize
        } : undefined
      });

      if (textOptions.blur > 0) {
        layers.push({
          type: 'effect',
          id: 'text-blur',
          description: `Depth blur effect (${textOptions.blur}px)`,
          properties: {
            blurAmount: textOptions.blur,
            appliedTo: 'text'
          }
        });
      }

      suggestions.push('Change the text content or message');
      suggestions.push('Adjust text positioning and size');
      suggestions.push('Modify text color and styling');
      suggestions.push('Add text effects or shadows');
      
      if (textOptions.blur === 0) {
        suggestions.push('Add depth blur to make text appear behind subject');
      }
    } else {
      suggestions.push('Add text overlay to the image');
      suggestions.push('Create a title or caption for the image');
    }

    // General composition suggestions
    if (currentImage) {
      suggestions.push('Enhance colors and lighting');
      suggestions.push('Apply artistic filters or effects');
      suggestions.push('Adjust overall mood and atmosphere');
      suggestions.push('Crop or reframe the composition');
    }

    // Create composite image URL
    let compositeImageUrl = '';
    if (processedCanvas) {
      try {
        compositeImageUrl = processedCanvas.toDataURL('image/png', 0.8);
      } catch (error) {
        console.warn('Failed to create composite image URL:', error);
        if (currentImage) {
          compositeImageUrl = currentImage.src;
        }
      }
    } else if (currentImage) {
      compositeImageUrl = currentImage.src;
    }

    return {
      dimensions: processedCanvas ? {
        width: processedCanvas.width,
        height: processedCanvas.height
      } : currentImage ? {
        width: currentImage.naturalWidth,
        height: currentImage.naturalHeight
      } : { width: 0, height: 0 },
      layers,
      hasSubject: imageMask !== null,
      hasBackground: currentImage !== null,
      hasText: textContent.trim().length > 0,
      hasEffects: (imageMask !== null) || (textOptions.blur > 0),
      compositeImageUrl,
      suggestions: suggestions.slice(0, 8) // Limit to 8 suggestions
    };
  }

  /**
   * Generate a detailed description of the current composition for AI context
   */
  static generateCompositionDescription(composition: CanvasComposition): string {
    const parts: string[] = [];

    parts.push(`Current canvas composition (${composition.dimensions.width}x${composition.dimensions.height}):`);

    // Describe layers
    composition.layers.forEach((layer, index) => {
      parts.push(`${index + 1}. ${layer.description}`);
      
      if (layer.type === 'text' && layer.properties.content) {
        parts.push(`   - Text: "${layer.properties.content}"`);
        parts.push(`   - Style: ${layer.properties.fontSize}px ${layer.properties.fontFamily}, ${layer.properties.style}`);
        parts.push(`   - Color: ${layer.properties.color}, Opacity: ${layer.properties.opacity}%`);
        if (layer.properties.blur > 0) {
          parts.push(`   - Depth blur: ${layer.properties.blur}px (behind subject effect)`);
        }
      }
      
      if (layer.type === 'image') {
        parts.push(`   - Dimensions: ${layer.properties.width}x${layer.properties.height}`);
        if (layer.properties.hasTransparency) {
          parts.push(`   - Background removed, subject isolated`);
        }
      }
    });

    // Add composition summary
    const features: string[] = [];
    if (composition.hasSubject) features.push('isolated subject');
    if (composition.hasBackground) features.push('background image');
    if (composition.hasText) features.push('text overlay');
    if (composition.hasEffects) features.push('visual effects');

    if (features.length > 0) {
      parts.push(`\nComposition includes: ${features.join(', ')}`);
    }

    return parts.join('\n');
  }

  /**
   * Create a canvas snapshot for AI processing
   */
  static async createCanvasSnapshot(
    processedCanvas: HTMLCanvasElement | null,
    currentImage: HTMLImageElement | null
  ): Promise<File | null> {
    try {
      let sourceCanvas = processedCanvas;
      
      // If no processed canvas, create one from the current image
      if (!sourceCanvas && currentImage) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        canvas.width = currentImage.naturalWidth;
        canvas.height = currentImage.naturalHeight;
        ctx.drawImage(currentImage, 0, 0);
        sourceCanvas = canvas;
      }

      if (!sourceCanvas) return null;

      // Convert canvas to blob and then to File
      return new Promise((resolve) => {
        sourceCanvas!.toBlob((blob) => {
          if (blob) {
            const file = new File([blob], 'canvas-snapshot.png', {
              type: 'image/png',
              lastModified: Date.now()
            });
            resolve(file);
          } else {
            resolve(null);
          }
        }, 'image/png', 0.9);
      });
    } catch (error) {
      console.error('Failed to create canvas snapshot:', error);
      return null;
    }
  }
}
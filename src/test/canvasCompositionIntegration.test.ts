import { describe, it, expect, beforeEach } from 'vitest';
import { CanvasAnalyzer } from '@/lib/canvasAnalyzer';

describe('Canvas Composition Integration', () => {
  it('should analyze a complete composition with all layer types', async () => {
    // Mock image
    const mockImage = {
      naturalWidth: 1200,
      naturalHeight: 800,
      src: 'test-image.jpg'
    } as HTMLImageElement;

    // Mock canvas
    const mockCanvas = {
      width: 1200,
      height: 800,
      toDataURL: () => 'data:image/png;base64,mock-canvas-data'
    } as HTMLCanvasElement;

    // Mock mask (indicates subject extraction)
    const mockMask = {
      width: 1200,
      height: 800,
      data: new Uint8ClampedArray(1200 * 800 * 4)
    } as ImageData;

    // Text options with various effects
    const textOptions = {
      fontSize: 48,
      fontFamily: 'Helvetica',
      color: '#FF6B35',
      opacity: 85,
      horizontalPosition: 25,
      verticalPosition: 75,
      rotation: -15,
      blur: 6,
      bold: true,
      italic: false,
      underline: true
    };

    const composition = await CanvasAnalyzer.analyzeComposition(
      mockImage,
      mockCanvas,
      'Creative Text Behind Subject',
      textOptions,
      mockMask
    );

    // Verify composition structure
    expect(composition).toBeDefined();
    expect(composition.dimensions).toEqual({ width: 1200, height: 800 });
    
    // Verify layer detection
    expect(composition.hasBackground).toBe(true);
    expect(composition.hasText).toBe(true);
    expect(composition.hasSubject).toBe(true);
    expect(composition.hasEffects).toBe(true);

    // Verify layers are properly identified
    expect(composition.layers.length).toBeGreaterThanOrEqual(4);
    
    const imageLayer = composition.layers.find(l => l.type === 'image');
    expect(imageLayer).toBeDefined();
    expect(imageLayer?.properties.width).toBe(1200);
    expect(imageLayer?.properties.height).toBe(800);

    const textLayer = composition.layers.find(l => l.type === 'text');
    expect(textLayer).toBeDefined();
    expect(textLayer?.properties.content).toBe('Creative Text Behind Subject');
    expect(textLayer?.properties.fontSize).toBe(48);
    expect(textLayer?.properties.color).toBe('#FF6B35');
    expect(textLayer?.properties.style).toBe('bold, underlined');

    const backgroundRemovalEffect = composition.layers.find(l => l.id === 'background-removal');
    expect(backgroundRemovalEffect).toBeDefined();
    expect(backgroundRemovalEffect?.type).toBe('effect');

    const blurEffect = composition.layers.find(l => l.id === 'text-blur');
    expect(blurEffect).toBeDefined();
    expect(blurEffect?.properties.blurAmount).toBe(6);

    // Verify suggestions are generated
    expect(composition.suggestions.length).toBeGreaterThan(0);
    expect(composition.suggestions.length).toBeLessThanOrEqual(8);

    // Verify composite image URL
    expect(composition.compositeImageUrl).toBe('data:image/png;base64,mock-canvas-data');
  });

  it('should generate appropriate suggestions based on composition', async () => {
    // Test with subject extraction
    const compositionWithSubject = await CanvasAnalyzer.analyzeComposition(
      { naturalWidth: 800, naturalHeight: 600 } as HTMLImageElement,
      { width: 800, height: 600, toDataURL: () => 'data:image/png;base64,test' } as HTMLCanvasElement,
      'Test Text',
      {
        fontSize: 24, fontFamily: 'Arial', color: '#000000', opacity: 100,
        horizontalPosition: 50, verticalPosition: 50, rotation: 0, blur: 0,
        bold: false, italic: false, underline: false
      },
      { width: 800, height: 600, data: new Uint8ClampedArray(800 * 600 * 4) } as ImageData
    );

    const backgroundSuggestions = compositionWithSubject.suggestions.filter(s => 
      s.toLowerCase().includes('background')
    );
    expect(backgroundSuggestions.length).toBeGreaterThan(0);

    // Test without subject extraction
    const compositionWithoutSubject = await CanvasAnalyzer.analyzeComposition(
      { naturalWidth: 800, naturalHeight: 600 } as HTMLImageElement,
      { width: 800, height: 600, toDataURL: () => 'data:image/png;base64,test' } as HTMLCanvasElement,
      '',
      {
        fontSize: 24, fontFamily: 'Arial', color: '#000000', opacity: 100,
        horizontalPosition: 50, verticalPosition: 50, rotation: 0, blur: 0,
        bold: false, italic: false, underline: false
      },
      null
    );

    const removalSuggestions = compositionWithoutSubject.suggestions.filter(s => 
      s.toLowerCase().includes('remove') && s.toLowerCase().includes('background')
    );
    expect(removalSuggestions.length).toBeGreaterThan(0);
  });

  it('should create detailed composition description', async () => {
    const composition = await CanvasAnalyzer.analyzeComposition(
      { naturalWidth: 1000, naturalHeight: 750 } as HTMLImageElement,
      { width: 1000, height: 750, toDataURL: () => 'data:image/png;base64,test' } as HTMLCanvasElement,
      'Behind the Subject',
      {
        fontSize: 36,
        fontFamily: 'Georgia',
        color: '#2E86AB',
        opacity: 90,
        horizontalPosition: 30,
        verticalPosition: 70,
        rotation: 5,
        blur: 3,
        bold: false,
        italic: true,
        underline: false
      },
      { width: 1000, height: 750, data: new Uint8ClampedArray(1000 * 750 * 4) } as ImageData
    );

    const description = CanvasAnalyzer.generateCompositionDescription(composition);

    expect(description).toContain('Current canvas composition (1000x750)');
    expect(description).toContain('Behind the Subject');
    expect(description).toContain('36px Georgia');
    expect(description).toContain('italic');
    expect(description).toContain('#2E86AB');
    expect(description).toContain('Opacity: 90%');
    expect(description).toContain('Depth blur: 3px');
    expect(description).toContain('Background removed, subject isolated');
    expect(description).toContain('isolated subject, background image, text overlay, visual effects');
  });

  it('should handle edge cases gracefully', async () => {
    // Empty composition
    const emptyComposition = await CanvasAnalyzer.analyzeComposition(
      null, null, '', 
      {
        fontSize: 24, fontFamily: 'Arial', color: '#000000', opacity: 100,
        horizontalPosition: 50, verticalPosition: 50, rotation: 0, blur: 0,
        bold: false, italic: false, underline: false
      },
      null
    );

    expect(emptyComposition.layers).toHaveLength(0);
    expect(emptyComposition.hasBackground).toBe(false);
    expect(emptyComposition.hasText).toBe(false);
    expect(emptyComposition.hasSubject).toBe(false);
    expect(emptyComposition.hasEffects).toBe(false);
    expect(emptyComposition.suggestions.length).toBeGreaterThan(0); // Should still have general suggestions

    // Very long text
    const longText = 'A'.repeat(200);
    const longTextComposition = await CanvasAnalyzer.analyzeComposition(
      { naturalWidth: 800, naturalHeight: 600 } as HTMLImageElement,
      { width: 800, height: 600, toDataURL: () => 'data:image/png;base64,test' } as HTMLCanvasElement,
      longText,
      {
        fontSize: 12, fontFamily: 'Arial', color: '#000000', opacity: 100,
        horizontalPosition: 50, verticalPosition: 50, rotation: 0, blur: 0,
        bold: false, italic: false, underline: false
      },
      null
    );

    const textLayer = longTextComposition.layers.find(l => l.type === 'text');
    expect(textLayer?.description).toContain('...');
    expect(textLayer?.description.length).toBeLessThan(100); // Should be truncated
  });
});
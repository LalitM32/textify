import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CanvasAnalyzer } from '@/lib/canvasAnalyzer';

// Mock HTMLImageElement
const createMockImage = (width: number, height: number, src: string = 'test-image.jpg'): HTMLImageElement => {
  const img = {
    naturalWidth: width,
    naturalHeight: height,
    src,
    width,
    height
  } as HTMLImageElement;
  return img;
};

// Mock HTMLCanvasElement
const createMockCanvas = (width: number, height: number): HTMLCanvasElement => {
  const canvas = {
    width,
    height,
    toDataURL: vi.fn().mockReturnValue('data:image/png;base64,mock-canvas-data')
  } as unknown as HTMLCanvasElement;
  return canvas;
};

// Mock ImageData
const createMockImageData = (width: number, height: number): ImageData => {
  return {
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4)
  } as ImageData;
};

describe('CanvasAnalyzer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('analyzeComposition', () => {
    it('should analyze composition with image only', async () => {
      const mockImage = createMockImage(800, 600);
      const mockCanvas = createMockCanvas(800, 600);
      
      const composition = await CanvasAnalyzer.analyzeComposition(
        mockImage,
        mockCanvas,
        '', // No text
        {
          fontSize: 24,
          fontFamily: 'Arial',
          color: '#000000',
          opacity: 100,
          horizontalPosition: 50,
          verticalPosition: 50,
          rotation: 0,
          blur: 0,
          bold: false,
          italic: false,
          underline: false
        },
        null // No mask
      );

      expect(composition).toBeDefined();
      expect(composition.dimensions).toEqual({ width: 800, height: 600 });
      expect(composition.hasBackground).toBe(true);
      expect(composition.hasText).toBe(false);
      expect(composition.hasSubject).toBe(false);
      expect(composition.hasEffects).toBe(false);
      expect(composition.layers).toHaveLength(1);
      expect(composition.layers[0].type).toBe('image');
      expect(composition.suggestions.length).toBeGreaterThan(0);
    });

    it('should analyze composition with image and text', async () => {
      const mockImage = createMockImage(800, 600);
      const mockCanvas = createMockCanvas(800, 600);
      
      const composition = await CanvasAnalyzer.analyzeComposition(
        mockImage,
        mockCanvas,
        'Hello World',
        {
          fontSize: 24,
          fontFamily: 'Arial',
          color: '#FF0000',
          opacity: 80,
          horizontalPosition: 30,
          verticalPosition: 70,
          rotation: 15,
          blur: 2,
          bold: true,
          italic: false,
          underline: true
        },
        null
      );

      expect(composition.hasBackground).toBe(true);
      expect(composition.hasText).toBe(true);
      expect(composition.hasSubject).toBe(false);
      expect(composition.hasEffects).toBe(true); // blur > 0
      expect(composition.layers).toHaveLength(3); // image + text + blur effect
      
      const textLayer = composition.layers.find(l => l.type === 'text');
      expect(textLayer).toBeDefined();
      expect(textLayer?.properties.content).toBe('Hello World');
      expect(textLayer?.properties.fontSize).toBe(24);
      expect(textLayer?.properties.color).toBe('#FF0000');
      expect(textLayer?.properties.style).toBe('bold, underlined');
      
      const blurEffect = composition.layers.find(l => l.id === 'text-blur');
      expect(blurEffect).toBeDefined();
      expect(blurEffect?.properties.blurAmount).toBe(2);
    });

    it('should analyze composition with subject extraction', async () => {
      const mockImage = createMockImage(800, 600);
      const mockCanvas = createMockCanvas(800, 600);
      const mockMask = createMockImageData(800, 600);
      
      const composition = await CanvasAnalyzer.analyzeComposition(
        mockImage,
        mockCanvas,
        'Behind Text',
        {
          fontSize: 32,
          fontFamily: 'Helvetica',
          color: '#0000FF',
          opacity: 90,
          horizontalPosition: 50,
          verticalPosition: 50,
          rotation: 0,
          blur: 5,
          bold: false,
          italic: true,
          underline: false
        },
        mockMask
      );

      expect(composition.hasSubject).toBe(true);
      expect(composition.hasBackground).toBe(true);
      expect(composition.hasText).toBe(true);
      expect(composition.hasEffects).toBe(true);
      
      // Should have image, background removal effect, text, and blur effect
      expect(composition.layers).toHaveLength(4);
      
      const backgroundRemovalEffect = composition.layers.find(l => l.id === 'background-removal');
      expect(backgroundRemovalEffect).toBeDefined();
      expect(backgroundRemovalEffect?.type).toBe('effect');
      
      // Should suggest background-related edits
      const backgroundSuggestions = composition.suggestions.filter(s => 
        s.toLowerCase().includes('background')
      );
      expect(backgroundSuggestions.length).toBeGreaterThan(0);
    });

    it('should handle empty composition', async () => {
      const composition = await CanvasAnalyzer.analyzeComposition(
        null,
        null,
        '',
        {
          fontSize: 24,
          fontFamily: 'Arial',
          color: '#000000',
          opacity: 100,
          horizontalPosition: 50,
          verticalPosition: 50,
          rotation: 0,
          blur: 0,
          bold: false,
          italic: false,
          underline: false
        },
        null
      );

      expect(composition.hasBackground).toBe(false);
      expect(composition.hasText).toBe(false);
      expect(composition.hasSubject).toBe(false);
      expect(composition.hasEffects).toBe(false);
      expect(composition.layers).toHaveLength(0);
      expect(composition.dimensions).toEqual({ width: 0, height: 0 });
      expect(composition.suggestions.length).toBeGreaterThan(0);
    });

    it('should limit suggestions to maximum count', async () => {
      const mockImage = createMockImage(800, 600);
      const mockCanvas = createMockCanvas(800, 600);
      const mockMask = createMockImageData(800, 600);
      
      const composition = await CanvasAnalyzer.analyzeComposition(
        mockImage,
        mockCanvas,
        'Test Text',
        {
          fontSize: 24,
          fontFamily: 'Arial',
          color: '#000000',
          opacity: 100,
          horizontalPosition: 50,
          verticalPosition: 50,
          rotation: 0,
          blur: 3,
          bold: true,
          italic: true,
          underline: true
        },
        mockMask
      );

      // Should limit suggestions to 8
      expect(composition.suggestions.length).toBeLessThanOrEqual(8);
    });
  });

  describe('generateCompositionDescription', () => {
    it('should generate detailed composition description', async () => {
      const mockImage = createMockImage(1200, 800);
      const mockCanvas = createMockCanvas(1200, 800);
      const mockMask = createMockImageData(1200, 800);
      
      const composition = await CanvasAnalyzer.analyzeComposition(
        mockImage,
        mockCanvas,
        'Sample Text',
        {
          fontSize: 36,
          fontFamily: 'Georgia',
          color: '#FF5500',
          opacity: 85,
          horizontalPosition: 25,
          verticalPosition: 75,
          rotation: -10,
          blur: 4,
          bold: true,
          italic: false,
          underline: true
        },
        mockMask
      );

      const description = CanvasAnalyzer.generateCompositionDescription(composition);
      
      expect(description).toContain('Current canvas composition (1200x800)');
      expect(description).toContain('Sample Text');
      expect(description).toContain('36px Georgia');
      expect(description).toContain('bold, underlined');
      expect(description).toContain('#FF5500');
      expect(description).toContain('Opacity: 85%');
      expect(description).toContain('Depth blur: 4px');
      expect(description).toContain('Background removed, subject isolated');
      expect(description).toContain('isolated subject, background image, text overlay, visual effects');
    });

    it('should handle minimal composition', async () => {
      const composition = await CanvasAnalyzer.analyzeComposition(
        null,
        null,
        '',
        {
          fontSize: 24,
          fontFamily: 'Arial',
          color: '#000000',
          opacity: 100,
          horizontalPosition: 50,
          verticalPosition: 50,
          rotation: 0,
          blur: 0,
          bold: false,
          italic: false,
          underline: false
        },
        null
      );

      const description = CanvasAnalyzer.generateCompositionDescription(composition);
      
      expect(description).toContain('Current canvas composition (0x0)');
      expect(description).not.toContain('Composition includes:');
    });
  });

  describe('createCanvasSnapshot', () => {
    it('should create snapshot from processed canvas', async () => {
      const mockCanvas = createMockCanvas(800, 600);
      
      // Mock toBlob method
      const mockBlob = new Blob(['mock-image-data'], { type: 'image/png' });
      mockCanvas.toBlob = vi.fn().mockImplementation((callback) => {
        callback(mockBlob);
      });

      const snapshot = await CanvasAnalyzer.createCanvasSnapshot(mockCanvas, null);
      
      expect(snapshot).toBeInstanceOf(File);
      expect(snapshot?.name).toBe('canvas-snapshot.png');
      expect(snapshot?.type).toBe('image/png');
      expect(mockCanvas.toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        'image/png',
        0.9
      );
    });

    it('should create snapshot from current image when no processed canvas', async () => {
      const mockImage = createMockImage(600, 400);
      
      // Mock canvas creation
      const mockCanvas = createMockCanvas(600, 400);
      const mockContext = {
        drawImage: vi.fn()
      };
      
      vi.spyOn(document, 'createElement').mockReturnValue(mockCanvas);
      mockCanvas.getContext = vi.fn().mockReturnValue(mockContext);
      
      const mockBlob = new Blob(['mock-image-data'], { type: 'image/png' });
      mockCanvas.toBlob = vi.fn().mockImplementation((callback) => {
        callback(mockBlob);
      });

      const snapshot = await CanvasAnalyzer.createCanvasSnapshot(null, mockImage);
      
      expect(snapshot).toBeInstanceOf(File);
      expect(mockContext.drawImage).toHaveBeenCalledWith(mockImage, 0, 0);
    });

    it('should return null when no canvas or image available', async () => {
      const snapshot = await CanvasAnalyzer.createCanvasSnapshot(null, null);
      expect(snapshot).toBeNull();
    });

    it('should handle blob creation failure', async () => {
      const mockCanvas = createMockCanvas(800, 600);
      mockCanvas.toBlob = vi.fn().mockImplementation((callback) => {
        callback(null); // Simulate failure
      });

      const snapshot = await CanvasAnalyzer.createCanvasSnapshot(mockCanvas, null);
      expect(snapshot).toBeNull();
    });
  });
});
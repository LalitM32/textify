/**
 * Image utility functions for agent processing
 */

/**
 * Convert File to base64 string
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert file to base64'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Convert base64 string to File
 */
export function base64ToFile(base64: string, filename: string): File {
  const arr = base64.split(',');
  const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  
  return new File([u8arr], filename, { type: mime });
}

/**
 * Advanced compression options
 */
export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: 'webp' | 'jpeg' | 'png';
  progressive?: boolean;
  preserveExif?: boolean;
  targetSizeKB?: number;
}

/**
 * Compress image file to reduce size with advanced options
 */
export function compressImage(
  file: File, 
  maxWidth: number = 1920, 
  maxHeight: number = 1080, 
  quality: number = 0.8
): Promise<File> {
  const options: CompressionOptions = {
    maxWidth,
    maxHeight,
    quality,
    format: 'webp' // Default to WebP for better compression
  };
  
  return compressImageAdvanced(file, options);
}

/**
 * Advanced image compression with multiple optimization strategies
 */
export function compressImageAdvanced(
  file: File,
  options: CompressionOptions = {}
): Promise<File> {
  return new Promise((resolve, reject) => {
    const {
      maxWidth = 1920,
      maxHeight = 1080,
      quality = 0.8,
      format = 'webp',
      targetSizeKB
    } = options;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    if (!ctx) {
      reject(new Error('Could not get canvas context'));
      return;
    }

    img.onload = async () => {
      try {
        // Calculate optimal dimensions
        const { width: newWidth, height: newHeight } = calculateOptimalDimensions(
          img.width,
          img.height,
          maxWidth,
          maxHeight
        );

        // Set canvas dimensions
        canvas.width = newWidth;
        canvas.height = newHeight;

        // Apply image smoothing for better quality
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Draw image with high quality
        ctx.drawImage(img, 0, 0, newWidth, newHeight);

        // Determine output format
        const outputFormat = getSupportedFormat(format, file.type);
        
        // Compress with target size if specified
        if (targetSizeKB) {
          const result = await compressToTargetSize(
            canvas,
            outputFormat,
            targetSizeKB,
            file.name
          );
          resolve(result);
        } else {
          // Standard compression
          canvas.toBlob(
            (blob) => {
              if (blob) {
                const compressedFile = new File([blob], file.name, {
                  type: outputFormat,
                  lastModified: Date.now()
                });
                resolve(compressedFile);
              } else {
                reject(new Error('Failed to compress image'));
              }
            },
            outputFormat,
            quality
          );
        }
      } catch (error) {
        reject(error);
      }
    };

    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Calculate optimal dimensions maintaining aspect ratio
 */
function calculateOptimalDimensions(
  originalWidth: number,
  originalHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  let width = originalWidth;
  let height = originalHeight;

  // Calculate scaling factor
  const widthRatio = maxWidth / width;
  const heightRatio = maxHeight / height;
  const scaleFactor = Math.min(widthRatio, heightRatio, 1); // Don't upscale

  return {
    width: Math.round(width * scaleFactor),
    height: Math.round(height * scaleFactor)
  };
}

/**
 * Get supported format, fallback to JPEG if WebP not supported
 */
function getSupportedFormat(preferredFormat: string, originalType: string): string {
  // Check WebP support
  if (preferredFormat === 'webp') {
    const canvas = document.createElement('canvas');
    const webpSupported = canvas.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    
    if (webpSupported) {
      return 'image/webp';
    }
  }

  // Fallback to original type or JPEG
  if (originalType === 'image/png' && preferredFormat !== 'jpeg') {
    return 'image/png';
  }
  
  return 'image/jpeg';
}

/**
 * Compress image to target file size using binary search
 */
async function compressToTargetSize(
  canvas: HTMLCanvasElement,
  format: string,
  targetSizeKB: number,
  filename: string
): Promise<File> {
  const targetBytes = targetSizeKB * 1024;
  let minQuality = 0.1;
  let maxQuality = 0.95;
  let bestFile: File | null = null;
  let attempts = 0;
  const maxAttempts = 8;

  while (attempts < maxAttempts && (maxQuality - minQuality) > 0.05) {
    const currentQuality = (minQuality + maxQuality) / 2;
    
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, format, currentQuality);
    });

    if (!blob) {
      throw new Error('Failed to create blob during compression');
    }

    const file = new File([blob], filename, {
      type: format,
      lastModified: Date.now()
    });

    if (blob.size <= targetBytes) {
      bestFile = file;
      minQuality = currentQuality;
    } else {
      maxQuality = currentQuality;
    }

    attempts++;
  }

  if (!bestFile) {
    // If we couldn't reach target size, return the smallest we achieved
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, format, minQuality);
    });
    
    if (!blob) {
      throw new Error('Failed to compress image to target size');
    }

    bestFile = new File([blob], filename, {
      type: format,
      lastModified: Date.now()
    });
  }

  return bestFile;
}

/**
 * Get image dimensions from File
 */
export function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight
      });
      URL.revokeObjectURL(img.src);
    };
    
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      reject(new Error('Failed to load image'));
    };
    
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Validate image file format and size
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  // Check file type
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: 'Unsupported image format. Please use JPG, PNG, or WebP.'
    };
  }

  // Check file size (10MB limit)
  const maxSize = 10 * 1024 * 1024; // 10MB
  if (file.size > maxSize) {
    return {
      valid: false,
      error: 'Image is too large. Please use an image smaller than 10MB.'
    };
  }

  return { valid: true };
}

/**
 * Create a thumbnail from image file
 */
export function createThumbnail(
  file: File,
  maxSize: number = 200
): Promise<string> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    if (!ctx) {
      reject(new Error('Could not get canvas context'));
      return;
    }

    img.onload = () => {
      const { width, height } = img;
      const scale = Math.min(maxSize / width, maxSize / height);
      
      canvas.width = width * scale;
      canvas.height = height * scale;

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      
      const thumbnail = canvas.toDataURL(file.type, 0.7);
      resolve(thumbnail);
    };

    img.onerror = () => reject(new Error('Failed to create thumbnail'));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Download image from URL as File
 */
export async function downloadImageAsFile(url: string, filename: string): Promise<File> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.statusText}`);
    }
    
    const blob = await response.blob();
    return new File([blob], filename, { type: blob.type });
  } catch (error) {
    throw new Error(`Failed to download image: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Convert image URL to blob
 */
export async function urlToBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch image: ${response.statusText}`);
  }
  return response.blob();
}

/**
 * Check if browser supports required image processing features
 */
export function checkImageProcessingSupport(): { supported: boolean; missing: string[] } {
  const missing: string[] = [];

  if (typeof HTMLCanvasElement === 'undefined') {
    missing.push('Canvas API');
  }

  if (typeof File === 'undefined' || typeof Blob === 'undefined') {
    missing.push('File API');
  }

  if (typeof FileReader === 'undefined') {
    missing.push('FileReader API');
  }

  if (typeof URL === 'undefined' || typeof URL.createObjectURL === 'undefined') {
    missing.push('URL API');
  }

  return {
    supported: missing.length === 0,
    missing
  };
}
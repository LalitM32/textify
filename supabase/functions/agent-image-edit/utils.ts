import { AgentError, AgentErrorType } from './types.ts';

// Utility functions for the edge function

export function createError(
  type: AgentErrorType,
  message: string,
  details?: string,
  retryable: boolean = false
): AgentError {
  return {
    type,
    message,
    details,
    retryable
  };
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function extractMimeTypeFromDataUrl(dataUrl: string): string | null {
  const match = dataUrl.match(/^data:([^;]+);base64,/);
  return match ? match[1] : null;
}

export function extractBase64FromDataUrl(dataUrl: string): string | null {
  const match = dataUrl.match(/^data:[^;]+;base64,(.+)$/);
  return match ? match[1] : null;
}

export function isBase64DataUrl(url: string): boolean {
  return url.startsWith('data:') && url.includes('base64,');
}

export function sanitizePrompt(prompt: string): string {
  // Remove potentially harmful content and normalize whitespace
  return prompt
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 1000); // Limit prompt length
}

export function generateSessionId(): string {
  return crypto.randomUUID();
}

export function logRequest(
  method: string,
  path: string,
  userId?: string,
  sessionId?: string
): void {
  console.log(`[${new Date().toISOString()}] ${method} ${path}`, {
    userId,
    sessionId
  });
}

export function logError(error: unknown, context?: string): void {
  console.error(`[${new Date().toISOString()}] Error${context ? ` in ${context}` : ''}:`, error);
}

export function measureExecutionTime<T>(
  fn: () => Promise<T>
): Promise<{ result: T; executionTime: number }> {
  const start = performance.now();
  return fn().then(result => ({
    result,
    executionTime: Math.round(performance.now() - start)
  }));
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export function isValidBase64(str: string): boolean {
  try {
    return btoa(atob(str)) === str;
  } catch {
    return false;
  }
}

export function truncateString(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength - 3) + '...';
}
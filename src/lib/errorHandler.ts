/**
 * Comprehensive error handling utilities for agent mode
 */

import { toast } from 'sonner';
import { AgentError, AgentErrorType, ValidationResult } from '@/types/agent';

/**
 * Enhanced error messages with context and suggestions
 */
export const ENHANCED_ERROR_MESSAGES = {
  [AgentErrorType.NETWORK_ERROR]: {
    title: 'Connection Failed',
    message: 'Unable to connect to the AI service. Please check your internet connection.',
    suggestions: [
      'Check your internet connection',
      'Try refreshing the page',
      'Wait a moment and try again'
    ],
    retryable: true,
    severity: 'warning' as const
  },
  [AgentErrorType.API_ERROR]: {
    title: 'Service Unavailable',
    message: 'The AI service is temporarily unavailable. This usually resolves quickly.',
    suggestions: [
      'Wait a few minutes and try again',
      'Try with a different image',
      'Check our status page for updates'
    ],
    retryable: true,
    severity: 'error' as const
  },
  [AgentErrorType.VALIDATION_ERROR]: {
    title: 'Invalid Input',
    message: 'There\'s an issue with your image or prompt.',
    suggestions: [
      'Check that your image is in JPG, PNG, or WebP format',
      'Ensure your image is under 10MB',
      'Make sure your prompt is clear and specific'
    ],
    retryable: false,
    severity: 'warning' as const
  },
  [AgentErrorType.PROCESSING_ERROR]: {
    title: 'Processing Failed',
    message: 'The AI couldn\'t process your image with the given instructions.',
    suggestions: [
      'Try rephrasing your prompt',
      'Use a different image',
      'Try a simpler editing request'
    ],
    retryable: true,
    severity: 'error' as const
  },
  [AgentErrorType.RATE_LIMIT_ERROR]: {
    title: 'Too Many Requests',
    message: 'You\'ve made too many requests. Please wait before trying again.',
    suggestions: [
      'Wait 1-2 minutes before trying again',
      'Consider upgrading for higher limits',
      'Try batch processing multiple edits'
    ],
    retryable: true,
    severity: 'warning' as const
  },
  [AgentErrorType.UPLOAD_ERROR]: {
    title: 'Upload Failed',
    message: 'Failed to upload your image. Please try again.',
    suggestions: [
      'Check your internet connection',
      'Try compressing your image',
      'Refresh the page and try again',
      'The system will automatically use a fallback method'
    ],
    retryable: true,
    severity: 'error' as const
  },
  [AgentErrorType.STORAGE_ERROR]: {
    title: 'Storage Configuration Issue',
    message: 'Storage is not properly configured, but we\'ll use an alternative method.',
    suggestions: [
      'The system will automatically use a fallback upload method',
      'Your image processing will continue normally',
      'Contact support if you need persistent storage',
      'This is a temporary workaround'
    ],
    retryable: true,
    severity: 'warning' as const
  },
  [AgentErrorType.STORAGE_ERROR]: {
    title: 'Storage Error',
    message: 'There was an issue saving your image. Your work may not be saved.',
    suggestions: [
      'Try downloading your current image',
      'Refresh the page and start over',
      'Contact support if this persists'
    ],
    retryable: true,
    severity: 'error' as const
  }
};

/**
 * Toast notification types with enhanced styling
 */
export type ToastType = 'success' | 'error' | 'warning' | 'info' | 'loading';

/**
 * Enhanced toast notification options
 */
export interface EnhancedToastOptions {
  title?: string;
  description?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
  dismissible?: boolean;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'top-center' | 'bottom-center';
}

/**
 * Show enhanced toast notification with better UX
 */
export function showToast(
  type: ToastType,
  message: string,
  options: EnhancedToastOptions = {}
): string | number {
  const {
    title,
    description,
    duration = 4000,
    action,
    dismissible = true
  } = options;

  const toastOptions = {
    description: description || undefined,
    duration: type === 'loading' ? Infinity : duration,
    dismissible,
    action: action ? {
      label: action.label,
      onClick: action.onClick
    } : undefined
  };

  switch (type) {
    case 'success':
      return toast.success(title || message, toastOptions);
    case 'error':
      return toast.error(title || message, toastOptions);
    case 'warning':
      return toast.warning(title || message, toastOptions);
    case 'info':
      return toast.info(title || message, toastOptions);
    case 'loading':
      return toast.loading(title || message, toastOptions);
    default:
      return toast(title || message, toastOptions);
  }
}

/**
 * Show processing status toast with progress updates
 */
export function showProcessingToast(
  message: string,
  progress?: number
): string | number {
  const progressText = progress ? ` (${Math.round(progress)}%)` : '';
  return showToast('loading', `${message}${progressText}`, {
    duration: Infinity,
    dismissible: false
  });
}

/**
 * Update existing toast with new content
 */
export function updateToast(
  toastId: string | number,
  type: ToastType,
  message: string,
  options: EnhancedToastOptions = {}
): void {
  const { description, duration = 4000 } = options;

  switch (type) {
    case 'success':
      toast.success(message, { id: toastId, description, duration });
      break;
    case 'error':
      toast.error(message, { id: toastId, description, duration });
      break;
    case 'warning':
      toast.warning(message, { id: toastId, description, duration });
      break;
    case 'info':
      toast.info(message, { id: toastId, description, duration });
      break;
    default:
      toast(message, { id: toastId, description, duration });
  }
}

/**
 * Dismiss toast by ID
 */
export function dismissToast(toastId: string | number): void {
  toast.dismiss(toastId);
}

/**
 * Show enhanced error notification with retry option
 */
export function showErrorToast(
  error: AgentError,
  onRetry?: () => void
): string | number {
  const errorConfig = ENHANCED_ERROR_MESSAGES[error.type];
  
  const action = error.retryable && onRetry ? {
    label: 'Retry',
    onClick: onRetry
  } : undefined;

  return showToast('error', errorConfig.title, {
    description: `${errorConfig.message}\n\n${errorConfig.suggestions.map(s => `• ${s}`).join('\n')}`,
    duration: 8000,
    action
  });
}

/**
 * Show success notification with optional action
 */
export function showSuccessToast(
  message: string,
  details?: string,
  action?: { label: string; onClick: () => void }
): string | number {
  return showToast('success', message, {
    description: details,
    duration: 4000,
    action
  });
}

/**
 * Show validation error with specific field guidance
 */
export function showValidationError(
  field: string,
  error: string,
  suggestions?: string[]
): string | number {
  const description = suggestions ? 
    `${error}\n\nSuggestions:\n${suggestions.map(s => `• ${s}`).join('\n')}` : 
    error;

  return showToast('warning', `${field} Error`, {
    description,
    duration: 6000
  });
}

/**
 * Validate image file with enhanced feedback
 */
export function validateImageWithFeedback(file: File): ValidationResult {
  // Check file type
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    const error = 'Unsupported image format';
    showValidationError('Image Format', error, [
      'Use JPG, PNG, or WebP format',
      'Convert your image using an online tool',
      'Try a different image'
    ]);
    return { valid: false, error };
  }

  // Check file size (10MB limit)
  const maxSize = 10 * 1024 * 1024; // 10MB
  if (file.size > maxSize) {
    const error = 'Image is too large';
    const sizeMB = Math.round(file.size / (1024 * 1024));
    showValidationError('Image Size', `${error} (${sizeMB}MB)`, [
      'Compress your image to under 10MB',
      'Use a smaller resolution',
      'Try a different image format'
    ]);
    return { valid: false, error };
  }

  // Check minimum file size (avoid empty files) - more lenient
  const minSize = 100; // 100 bytes minimum (very small but not empty)
  if (file.size < minSize) {
    const error = 'Image file appears to be empty or corrupted';
    showValidationError('Image File', error, [
      'Make sure the image file is not corrupted',
      'Try a different image',
      'Check that the file uploaded correctly'
    ]);
    return { valid: false, error };
  }

  // For browser environments, validate image dimensions
  if (typeof window !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
    return new Promise<ValidationResult>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const minWidth = 32;   // Much more lenient - 32px minimum
        const minHeight = 32;  // Much more lenient - 32px minimum
        const maxWidth = 8192; // Increased to 8K resolution
        const maxHeight = 8192; // Increased to 8K resolution
        
        if (img.naturalWidth < minWidth || img.naturalHeight < minHeight) {
          const error = 'Image is too small for processing';
          showValidationError('Image Dimensions', error, [
            `Use an image at least ${minWidth}×${minHeight} pixels`,
            'Try a higher resolution image',
            'Check that the image loaded correctly'
          ]);
          resolve({ valid: false, error });
        } else if (img.naturalWidth > maxWidth || img.naturalHeight > maxHeight) {
          const error = 'Image dimensions are too large';
          showValidationError('Image Dimensions', error, [
            `Use an image smaller than ${maxWidth}×${maxHeight} pixels`,
            'Resize your image before uploading',
            'Try a different image'
          ]);
          resolve({ valid: false, error });
        } else {
          resolve({ valid: true });
        }
        
        URL.revokeObjectURL(img.src);
      };
      
      img.onerror = () => {
        const error = 'Invalid or corrupted image';
        showValidationError('Image File', error, [
          'Try a different image',
          'Check that the file isn\'t corrupted',
          'Use a standard image format'
        ]);
        URL.revokeObjectURL(img.src);
        resolve({ valid: false, error });
      };
      
      img.src = URL.createObjectURL(file);
    }) as any; // Type assertion for sync return
  }

  // For non-browser environments (like tests), return basic validation
  return { valid: true };
}

/**
 * Validate prompt with enhanced feedback
 */
export function validatePromptWithFeedback(prompt: string): ValidationResult {
  const trimmed = prompt.trim();
  
  if (!trimmed) {
    showValidationError('Prompt', 'Please enter an editing instruction', [
      'Describe what you want to change',
      'Be specific about the desired result',
      'Try examples like "make this more dramatic" or "remove the background"'
    ]);
    return { valid: false, error: 'Empty prompt' };
  }

  if (trimmed.length < 3) {
    showValidationError('Prompt', 'Prompt is too short', [
      'Use at least 3 characters',
      'Be more descriptive',
      'Add details about what you want'
    ]);
    return { valid: false, error: 'Prompt too short' };
  }

  if (trimmed.length > 1000) {
    showValidationError('Prompt', 'Prompt is too long', [
      'Keep instructions under 1000 characters',
      'Focus on the main changes you want',
      'Break complex edits into multiple steps'
    ]);
    return { valid: false, error: 'Prompt too long' };
  }

  // Check for potentially problematic content
  const problematicWords = ['nsfw', 'explicit', 'violent', 'illegal', 'harmful', 'dangerous'];
  const hasProblematicContent = problematicWords.some(word => 
    trimmed.toLowerCase().includes(word)
  );

  if (hasProblematicContent) {
    showValidationError('Prompt', 'Prompt contains inappropriate content', [
      'Use family-friendly language',
      'Focus on creative and artistic edits',
      'Avoid explicit or violent content'
    ]);
    return { valid: false, error: 'Inappropriate content' };
  }

  // Check for special characters that might cause issues
  const specialCharPattern = /[<>{}[\]\\]/;
  if (specialCharPattern.test(trimmed)) {
    showValidationError('Prompt', 'Prompt contains unsupported characters', [
      'Avoid using special characters like < > { } [ ] \\',
      'Use plain text descriptions',
      'Focus on natural language instructions'
    ]);
    return { valid: false, error: 'Invalid characters' };
  }

  // Check for overly repetitive content
  const words = trimmed.toLowerCase().split(/\s+/);
  const wordCounts = words.reduce((acc, word) => {
    acc[word] = (acc[word] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const maxWordRepetition = Math.max(...Object.values(wordCounts));
  if (maxWordRepetition > 5 && words.length > 10) {
    showValidationError('Prompt', 'Prompt appears to be repetitive', [
      'Avoid repeating the same words too many times',
      'Use varied language to describe your request',
      'Be concise and clear in your instructions'
    ]);
    return { valid: false, error: 'Repetitive content' };
  }

  // Check for common prompt injection patterns
  const injectionPatterns = [
    /ignore\s+previous\s+instructions/i,
    /system\s*:/i,
    /assistant\s*:/i,
    /\[system\]/i,
    /\[\/system\]/i
  ];

  const hasInjectionPattern = injectionPatterns.some(pattern => pattern.test(trimmed));
  if (hasInjectionPattern) {
    showValidationError('Prompt', 'Prompt contains system commands', [
      'Use natural language to describe your editing request',
      'Avoid technical or system-like commands',
      'Focus on what you want the image to look like'
    ]);
    return { valid: false, error: 'System commands detected' };
  }

  return { valid: true };
}

/**
 * Show network status notification
 */
export function showNetworkStatus(online: boolean): void {
  if (online) {
    showToast('success', 'Connection Restored', {
      description: 'You\'re back online. You can continue editing.',
      duration: 3000
    });
  } else {
    showToast('warning', 'Connection Lost', {
      description: 'Check your internet connection. Some features may not work.',
      duration: 0 // Keep visible until connection restored
    });
  }
}

/**
 * Show rate limit warning with countdown
 */
export function showRateLimitWarning(resetTime: Date): string | number {
  const now = new Date();
  const waitTime = Math.ceil((resetTime.getTime() - now.getTime()) / 1000);
  
  return showToast('warning', 'Rate Limit Reached', {
    description: `Please wait ${waitTime} seconds before trying again.`,
    duration: waitTime * 1000,
    dismissible: false
  });
}

/**
 * Show session statistics
 */
export function showSessionStats(stats: {
  edits: number;
  successRate: number;
  totalTime: number;
}): void {
  const minutes = Math.round(stats.totalTime / 60000);
  const successPercent = Math.round(stats.successRate * 100);
  
  showToast('info', 'Session Summary', {
    description: `${stats.edits} edits completed with ${successPercent}% success rate in ${minutes} minutes.`,
    duration: 6000
  });
}

/**
 * Create error from unknown error type
 */
export function createAgentError(
  type: AgentErrorType,
  originalError: unknown,
  context: string
): AgentError {
  const errorConfig = ENHANCED_ERROR_MESSAGES[type];
  const originalErrorObj = originalError instanceof Error ? 
    originalError : 
    new Error(String(originalError));

  const error = new Error(errorConfig.message) as AgentError;
  error.type = type;
  error.originalError = originalErrorObj;
  error.userMessage = errorConfig.message;
  error.technicalDetails = `${context}: ${originalErrorObj.message}`;
  error.retryable = errorConfig.retryable;
  error.name = 'AgentError';

  return error;
}

/**
 * Log error for debugging and analytics
 */
export function logError(error: AgentError, context?: Record<string, any>): void {
  const errorLog = {
    type: error.type,
    message: error.message,
    userMessage: error.userMessage,
    technicalDetails: error.technicalDetails,
    retryable: error.retryable,
    timestamp: new Date().toISOString(),
    context,
    stack: error.stack,
    originalError: error.originalError ? {
      message: error.originalError.message,
      stack: error.originalError.stack
    } : undefined
  };

  console.error('Agent Error:', errorLog);

  // In production, you might want to send this to an error tracking service
  // Example: Sentry.captureException(error, { extra: errorLog });
}

/**
 * Show processing status with detailed progress information
 */
export function showProcessingStatus(
  stage: 'uploading' | 'processing' | 'finalizing',
  progress?: number,
  details?: string
): string | number {
  const stageMessages = {
    uploading: 'Uploading your image...',
    processing: 'AI is editing your image...',
    finalizing: 'Finalizing your edit...'
  };

  const message = stageMessages[stage];
  const progressText = progress ? ` (${Math.round(progress)}%)` : '';
  const detailsText = details ? `\n${details}` : '';

  return showToast('loading', `${message}${progressText}`, {
    description: detailsText || 'This may take a few moments',
    duration: Infinity,
    dismissible: false
  });
}

/**
 * Show batch operation status for multiple operations
 */
export function showBatchOperationStatus(
  completed: number,
  total: number,
  operation: string
): string | number {
  const progress = Math.round((completed / total) * 100);
  return showToast('loading', `${operation} Progress`, {
    description: `${completed} of ${total} completed (${progress}%)`,
    duration: Infinity,
    dismissible: false
  });
}

/**
 * Show connection quality warning
 */
export function showConnectionQualityWarning(quality: 'slow' | 'unstable'): void {
  const messages = {
    slow: {
      title: 'Slow Connection Detected',
      description: 'Processing may take longer than usual. Consider using a smaller image or waiting for better connectivity.'
    },
    unstable: {
      title: 'Unstable Connection',
      description: 'Your connection seems unstable. We\'ll automatically retry if requests fail.'
    }
  };

  const message = messages[quality];
  showToast('warning', message.title, {
    description: message.description,
    duration: 8000
  });
}

/**
 * Show quota or usage warning
 */
export function showUsageWarning(
  type: 'quota' | 'rate_limit' | 'daily_limit',
  remaining?: number,
  resetTime?: Date
): void {
  const messages = {
    quota: {
      title: 'Usage Quota Warning',
      description: remaining 
        ? `You have ${remaining} edits remaining in your current plan.`
        : 'You\'re approaching your usage quota. Consider upgrading for unlimited edits.'
    },
    rate_limit: {
      title: 'Rate Limit Warning',
      description: 'You\'re making requests too quickly. Please wait a moment before trying again.'
    },
    daily_limit: {
      title: 'Daily Limit Reached',
      description: resetTime 
        ? `Your daily limit has been reached. Resets at ${resetTime.toLocaleTimeString()}.`
        : 'You\'ve reached your daily editing limit. Try again tomorrow or upgrade your plan.'
    }
  };

  const message = messages[type];
  showToast('warning', message.title, {
    description: message.description,
    duration: 10000
  });
}

/**
 * Show feature availability notification
 */
export function showFeatureAvailability(
  feature: string,
  available: boolean,
  reason?: string
): void {
  if (available) {
    showToast('success', `${feature} Available`, {
      description: 'This feature is now ready to use.',
      duration: 3000
    });
  } else {
    showToast('info', `${feature} Unavailable`, {
      description: reason || 'This feature is temporarily unavailable.',
      duration: 5000
    });
  }
}

/**
 * Show maintenance or service status notification
 */
export function showServiceStatus(
  status: 'maintenance' | 'degraded' | 'operational',
  message?: string,
  estimatedDuration?: string
): void {
  const statusConfig = {
    maintenance: {
      type: 'warning' as const,
      title: 'Scheduled Maintenance',
      defaultMessage: 'The service is undergoing scheduled maintenance.'
    },
    degraded: {
      type: 'warning' as const,
      title: 'Service Degraded',
      defaultMessage: 'The service is experiencing some issues but remains functional.'
    },
    operational: {
      type: 'success' as const,
      title: 'Service Restored',
      defaultMessage: 'All systems are now operational.'
    }
  };

  const config = statusConfig[status];
  const description = message || config.defaultMessage;
  const durationText = estimatedDuration ? `\nEstimated duration: ${estimatedDuration}` : '';

  showToast(config.type, config.title, {
    description: `${description}${durationText}`,
    duration: status === 'operational' ? 4000 : 0
  });
}

/**
 * Show detailed error breakdown for complex errors
 */
export function showDetailedError(
  error: AgentError,
  steps: string[],
  onRetry?: () => void,
  onSupport?: () => void
): void {
  const errorConfig = ENHANCED_ERROR_MESSAGES[error.type];
  
  const description = [
    errorConfig.message,
    '',
    'What happened:',
    ...steps.map(step => `• ${step}`),
    '',
    'Suggestions:',
    ...errorConfig.suggestions.map(suggestion => `• ${suggestion}`)
  ].join('\n');

  const actions = [];
  if (error.retryable && onRetry) {
    actions.push({ label: 'Retry', onClick: onRetry });
  }
  if (onSupport) {
    actions.push({ label: 'Get Help', onClick: onSupport });
  }

  showToast('error', errorConfig.title, {
    description,
    duration: 12000,
    action: actions[0] // Toast can only show one action, prioritize retry
  });
}

/**
 * Show performance tips based on user's device/connection
 */
export function showPerformanceTips(
  deviceType: 'mobile' | 'desktop',
  connectionSpeed: 'slow' | 'fast'
): void {
  const tips = {
    mobile: {
      slow: [
        'Use smaller images for faster processing',
        'Close other apps to free up memory',
        'Connect to Wi-Fi for better performance'
      ],
      fast: [
        'You can use larger images for better quality',
        'Try batch processing multiple edits',
        'Enable high-quality mode in settings'
      ]
    },
    desktop: {
      slow: [
        'Compress images before uploading',
        'Use a wired connection if possible',
        'Close unnecessary browser tabs'
      ],
      fast: [
        'You can process high-resolution images',
        'Try advanced editing features',
        'Enable real-time preview mode'
      ]
    }
  };

  const deviceTips = tips[deviceType][connectionSpeed];
  
  showToast('info', 'Performance Tips', {
    description: deviceTips.map(tip => `• ${tip}`).join('\n'),
    duration: 8000
  });
}

/**
 * Show contextual help based on current error
 */
export function showContextualHelp(error: AgentError): void {
  const helpContent = {
    [AgentErrorType.NETWORK_ERROR]: {
      title: 'Connection Troubleshooting',
      steps: [
        'Check your internet connection',
        'Try refreshing the page',
        'Disable VPN if you\'re using one',
        'Switch to a different network if possible'
      ]
    },
    [AgentErrorType.VALIDATION_ERROR]: {
      title: 'Image Requirements',
      steps: [
        'Use JPG, PNG, or WebP format',
        'Keep file size under 10MB',
        'Ensure minimum dimensions of 100×100 pixels',
        'Check that the image isn\'t corrupted'
      ]
    },
    [AgentErrorType.PROCESSING_ERROR]: {
      title: 'Processing Tips',
      steps: [
        'Try a simpler, more specific prompt',
        'Use clear, descriptive language',
        'Avoid overly complex requests',
        'Try a different image if the issue persists'
      ]
    },
    [AgentErrorType.RATE_LIMIT_ERROR]: {
      title: 'Rate Limit Information',
      steps: [
        'Wait 1-2 minutes before trying again',
        'Consider upgrading for higher limits',
        'Batch your edits to be more efficient',
        'Use the queue system for multiple requests'
      ]
    },
    [AgentErrorType.API_ERROR]: {
      title: 'Service Issues',
      steps: [
        'This is usually temporary',
        'Try again in a few minutes',
        'Check our status page for updates',
        'Contact support if it persists'
      ]
    },
    [AgentErrorType.UPLOAD_ERROR]: {
      title: 'Upload Troubleshooting',
      steps: [
        'Check your internet connection',
        'Try compressing your image',
        'Ensure the file isn\'t corrupted',
        'Try uploading a different image'
      ]
    },
    [AgentErrorType.STORAGE_ERROR]: {
      title: 'Storage Issues',
      steps: [
        'Try downloading your current work',
        'Refresh the page and try again',
        'Clear your browser cache',
        'Contact support if data is lost'
      ]
    }
  };

  const help = helpContent[error.type];
  if (help) {
    showToast('info', help.title, {
      description: help.steps.map((step, index) => `${index + 1}. ${step}`).join('\n'),
      duration: 15000
    });
  }
}

/**
 * Show error recovery suggestions
 */
export function showErrorRecovery(
  error: AgentError,
  onRetry?: () => void,
  onReset?: () => void,
  onSupport?: () => void
): void {
  const recoveryOptions = [];
  
  if (error.retryable && onRetry) {
    recoveryOptions.push('• Try again with the same settings');
  }
  
  if (onReset) {
    recoveryOptions.push('• Reset and start over');
  }
  
  recoveryOptions.push('• Try with a different image or prompt');
  recoveryOptions.push('• Check your internet connection');
  
  if (onSupport) {
    recoveryOptions.push('• Contact support for help');
  }

  showToast('info', 'Recovery Options', {
    description: recoveryOptions.join('\n'),
    duration: 10000,
    action: error.retryable && onRetry ? {
      label: 'Try Again',
      onClick: onRetry
    } : undefined
  });
}

/**
 * Show system health status
 */
export function showSystemHealth(
  status: 'healthy' | 'degraded' | 'down',
  details?: {
    uptime?: string;
    responseTime?: number;
    errorRate?: number;
  }
): void {
  const statusConfig = {
    healthy: {
      type: 'success' as const,
      title: 'System Healthy',
      icon: '✅'
    },
    degraded: {
      type: 'warning' as const,
      title: 'System Degraded',
      icon: '⚠️'
    },
    down: {
      type: 'error' as const,
      title: 'System Down',
      icon: '❌'
    }
  };

  const config = statusConfig[status];
  let description = `${config.icon} Service is currently ${status}`;
  
  if (details) {
    const detailLines = [];
    if (details.uptime) detailLines.push(`Uptime: ${details.uptime}`);
    if (details.responseTime) detailLines.push(`Response time: ${details.responseTime}ms`);
    if (details.errorRate) detailLines.push(`Error rate: ${details.errorRate}%`);
    
    if (detailLines.length > 0) {
      description += '\n\n' + detailLines.join('\n');
    }
  }

  showToast(config.type, config.title, {
    description,
    duration: status === 'healthy' ? 3000 : 8000
  });
}
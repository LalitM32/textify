import { PaymentErrorType, type PaymentError } from '../types';

/**
 * Enhanced payment error types with more specific categorization
 */
export enum DetailedPaymentErrorType {
  // Configuration Errors
  INVALID_API_KEY = 'INVALID_API_KEY',
  MISSING_CONFIGURATION = 'MISSING_CONFIGURATION',
  ENVIRONMENT_MISMATCH = 'ENVIRONMENT_MISMATCH',
  
  // Network Errors
  CONNECTION_TIMEOUT = 'CONNECTION_TIMEOUT',
  NETWORK_UNAVAILABLE = 'NETWORK_UNAVAILABLE',
  SERVER_ERROR = 'SERVER_ERROR',
  RATE_LIMITED = 'RATE_LIMITED',
  
  // Validation Errors
  INVALID_PRODUCT_ID = 'INVALID_PRODUCT_ID',
  INVALID_QUANTITY = 'INVALID_QUANTITY',
  INVALID_EMAIL = 'INVALID_EMAIL',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
  
  // Payment Errors
  CARD_DECLINED = 'CARD_DECLINED',
  INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
  EXPIRED_CARD = 'EXPIRED_CARD',
  INVALID_CARD = 'INVALID_CARD',
  PAYMENT_METHOD_NOT_SUPPORTED = 'PAYMENT_METHOD_NOT_SUPPORTED',
  
  // SDK Errors
  SDK_NOT_LOADED = 'SDK_NOT_LOADED',
  SDK_INITIALIZATION_FAILED = 'SDK_INITIALIZATION_FAILED',
  CHECKOUT_ALREADY_OPEN = 'CHECKOUT_ALREADY_OPEN',
  
  // Webhook Errors
  INVALID_WEBHOOK_SIGNATURE = 'INVALID_WEBHOOK_SIGNATURE',
  WEBHOOK_PROCESSING_FAILED = 'WEBHOOK_PROCESSING_FAILED',
  WEBHOOK_TIMEOUT = 'WEBHOOK_TIMEOUT',
  
  // Generic Errors
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE'
}

/**
 * Error severity levels for different types of errors
 */
export enum PaymentErrorSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

/**
 * Enhanced payment error interface with additional metadata
 */
export interface EnhancedPaymentError extends PaymentError {
  detailedType: DetailedPaymentErrorType;
  severity: PaymentErrorSeverity;
  userMessage: string;
  technicalMessage: string;
  recoverable: boolean;
  retryable: boolean;
  retryAfter?: number; // seconds
  supportCode?: string;
  context?: Record<string, any>;
}

/**
 * Error recovery action types
 */
export enum ErrorRecoveryAction {
  RETRY = 'RETRY',
  REFRESH_CONFIG = 'REFRESH_CONFIG',
  CONTACT_SUPPORT = 'CONTACT_SUPPORT',
  USE_ALTERNATIVE = 'USE_ALTERNATIVE',
  WAIT_AND_RETRY = 'WAIT_AND_RETRY',
  NONE = 'NONE'
}

/**
 * Error recovery suggestion interface
 */
export interface ErrorRecoveryOption {
  action: ErrorRecoveryAction;
  label: string;
  description: string;
  autoExecute?: boolean;
  delay?: number; // seconds
}

/**
 * User-friendly error messages mapping
 */
const ERROR_MESSAGES: Record<DetailedPaymentErrorType, {
  userMessage: string;
  technicalMessage: string;
  severity: PaymentErrorSeverity;
  recoverable: boolean;
  retryable: boolean;
  recoveryOptions: ErrorRecoveryOption[];
}> = {
  // Configuration Errors
  [DetailedPaymentErrorType.INVALID_API_KEY]: {
    userMessage: 'Payment system configuration error. Please contact support.',
    technicalMessage: 'Invalid or expired API key provided',
    severity: PaymentErrorSeverity.CRITICAL,
    recoverable: false,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.CONTACT_SUPPORT,
        label: 'Contact Support',
        description: 'Get help from our support team'
      }
    ]
  },
  
  [DetailedPaymentErrorType.MISSING_CONFIGURATION]: {
    userMessage: 'Payment system is not properly configured. Please try again later.',
    technicalMessage: 'Required configuration parameters are missing',
    severity: PaymentErrorSeverity.CRITICAL,
    recoverable: false,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.REFRESH_CONFIG,
        label: 'Refresh Page',
        description: 'Reload the page to refresh configuration'
      }
    ]
  },
  
  [DetailedPaymentErrorType.ENVIRONMENT_MISMATCH]: {
    userMessage: 'Payment system configuration mismatch. Please contact support.',
    technicalMessage: 'Environment configuration does not match current mode',
    severity: PaymentErrorSeverity.HIGH,
    recoverable: false,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.CONTACT_SUPPORT,
        label: 'Contact Support',
        description: 'Report this configuration issue'
      }
    ]
  },
  
  // Network Errors
  [DetailedPaymentErrorType.CONNECTION_TIMEOUT]: {
    userMessage: 'Connection timed out. Please check your internet connection and try again.',
    technicalMessage: 'Request timed out while connecting to payment service',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.RETRY,
        label: 'Try Again',
        description: 'Retry the payment process'
      },
      {
        action: ErrorRecoveryAction.WAIT_AND_RETRY,
        label: 'Wait and Retry',
        description: 'Wait a moment and try again',
        delay: 5
      }
    ]
  },
  
  [DetailedPaymentErrorType.NETWORK_UNAVAILABLE]: {
    userMessage: 'Unable to connect to payment service. Please check your internet connection.',
    technicalMessage: 'Network connection to payment service is unavailable',
    severity: PaymentErrorSeverity.HIGH,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.RETRY,
        label: 'Try Again',
        description: 'Check your connection and retry'
      }
    ]
  },
  
  [DetailedPaymentErrorType.SERVER_ERROR]: {
    userMessage: 'Payment service is temporarily unavailable. Please try again in a few minutes.',
    technicalMessage: 'Payment service returned a server error',
    severity: PaymentErrorSeverity.HIGH,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.WAIT_AND_RETRY,
        label: 'Try Again Later',
        description: 'Wait a few minutes and try again',
        delay: 60
      }
    ]
  },
  
  [DetailedPaymentErrorType.RATE_LIMITED]: {
    userMessage: 'Too many payment attempts. Please wait a moment and try again.',
    technicalMessage: 'Rate limit exceeded for payment requests',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.WAIT_AND_RETRY,
        label: 'Wait and Try Again',
        description: 'Wait for the rate limit to reset',
        delay: 30
      }
    ]
  },
  
  // Validation Errors
  [DetailedPaymentErrorType.INVALID_PRODUCT_ID]: {
    userMessage: 'The selected product is not available. Please refresh the page and try again.',
    technicalMessage: 'Invalid or non-existent product ID provided',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.REFRESH_CONFIG,
        label: 'Refresh Page',
        description: 'Reload the page to get updated product information'
      }
    ]
  },
  
  [DetailedPaymentErrorType.INVALID_QUANTITY]: {
    userMessage: 'Invalid quantity selected. Please check your selection and try again.',
    technicalMessage: 'Product quantity must be greater than 0',
    severity: PaymentErrorSeverity.LOW,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.NONE,
        label: 'Update Quantity',
        description: 'Please select a valid quantity'
      }
    ]
  },
  
  [DetailedPaymentErrorType.INVALID_EMAIL]: {
    userMessage: 'Please enter a valid email address.',
    technicalMessage: 'Invalid email format provided',
    severity: PaymentErrorSeverity.LOW,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.NONE,
        label: 'Correct Email',
        description: 'Please enter a valid email address'
      }
    ]
  },
  
  [DetailedPaymentErrorType.MISSING_REQUIRED_FIELD]: {
    userMessage: 'Please fill in all required fields.',
    technicalMessage: 'Required field is missing from payment request',
    severity: PaymentErrorSeverity.LOW,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.NONE,
        label: 'Complete Form',
        description: 'Please fill in all required information'
      }
    ]
  },
  
  // Payment Errors
  [DetailedPaymentErrorType.CARD_DECLINED]: {
    userMessage: 'Your card was declined. Please try a different payment method or contact your bank.',
    technicalMessage: 'Payment was declined by the card issuer',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.USE_ALTERNATIVE,
        label: 'Try Different Card',
        description: 'Use a different payment method'
      },
      {
        action: ErrorRecoveryAction.CONTACT_SUPPORT,
        label: 'Contact Bank',
        description: 'Contact your bank for assistance'
      }
    ]
  },
  
  [DetailedPaymentErrorType.INSUFFICIENT_FUNDS]: {
    userMessage: 'Insufficient funds. Please check your account balance or use a different payment method.',
    technicalMessage: 'Payment declined due to insufficient funds',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.USE_ALTERNATIVE,
        label: 'Different Payment Method',
        description: 'Try using a different card or payment method'
      }
    ]
  },
  
  [DetailedPaymentErrorType.EXPIRED_CARD]: {
    userMessage: 'Your card has expired. Please use a different payment method.',
    technicalMessage: 'Payment card has expired',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.USE_ALTERNATIVE,
        label: 'Use Different Card',
        description: 'Please use a card that has not expired'
      }
    ]
  },
  
  [DetailedPaymentErrorType.INVALID_CARD]: {
    userMessage: 'Invalid card information. Please check your card details and try again.',
    technicalMessage: 'Invalid card number or details provided',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.NONE,
        label: 'Check Card Details',
        description: 'Verify your card information is correct'
      }
    ]
  },
  
  [DetailedPaymentErrorType.PAYMENT_METHOD_NOT_SUPPORTED]: {
    userMessage: 'This payment method is not supported. Please try a different payment method.',
    technicalMessage: 'Payment method is not supported for this transaction',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.USE_ALTERNATIVE,
        label: 'Different Payment Method',
        description: 'Choose a supported payment method'
      }
    ]
  },
  
  // SDK Errors
  [DetailedPaymentErrorType.SDK_NOT_LOADED]: {
    userMessage: 'Payment system is loading. Please wait a moment and try again.',
    technicalMessage: 'Payment SDK is not loaded or initialized',
    severity: PaymentErrorSeverity.HIGH,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.WAIT_AND_RETRY,
        label: 'Wait and Try Again',
        description: 'Wait for the payment system to load',
        delay: 3
      }
    ]
  },
  
  [DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED]: {
    userMessage: 'Payment system failed to initialize. Please refresh the page and try again.',
    technicalMessage: 'Failed to initialize payment SDK',
    severity: PaymentErrorSeverity.HIGH,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.REFRESH_CONFIG,
        label: 'Refresh Page',
        description: 'Reload the page to reinitialize the payment system'
      }
    ]
  },
  
  [DetailedPaymentErrorType.CHECKOUT_ALREADY_OPEN]: {
    userMessage: 'A payment window is already open. Please complete or close it before starting a new payment.',
    technicalMessage: 'Checkout overlay is already open',
    severity: PaymentErrorSeverity.LOW,
    recoverable: true,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.NONE,
        label: 'Close Existing Checkout',
        description: 'Complete or close the existing payment window'
      }
    ]
  },
  
  // Webhook Errors
  [DetailedPaymentErrorType.INVALID_WEBHOOK_SIGNATURE]: {
    userMessage: 'Payment verification failed. Please contact support if this persists.',
    technicalMessage: 'Webhook signature verification failed',
    severity: PaymentErrorSeverity.HIGH,
    recoverable: false,
    retryable: false,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.CONTACT_SUPPORT,
        label: 'Contact Support',
        description: 'Report this security issue'
      }
    ]
  },
  
  [DetailedPaymentErrorType.WEBHOOK_PROCESSING_FAILED]: {
    userMessage: 'Payment processing encountered an issue. We are working to resolve this.',
    technicalMessage: 'Failed to process webhook event',
    severity: PaymentErrorSeverity.HIGH,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.WAIT_AND_RETRY,
        label: 'Check Status Later',
        description: 'Check your payment status in a few minutes',
        delay: 300
      }
    ]
  },
  
  [DetailedPaymentErrorType.WEBHOOK_TIMEOUT]: {
    userMessage: 'Payment confirmation is taking longer than expected. Please check your payment status.',
    technicalMessage: 'Webhook processing timed out',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.WAIT_AND_RETRY,
        label: 'Check Status',
        description: 'Check your payment status',
        delay: 60
      }
    ]
  },
  
  // Generic Errors
  [DetailedPaymentErrorType.UNKNOWN_ERROR]: {
    userMessage: 'An unexpected error occurred. Please try again or contact support if the problem persists.',
    technicalMessage: 'Unknown error occurred during payment processing',
    severity: PaymentErrorSeverity.MEDIUM,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.RETRY,
        label: 'Try Again',
        description: 'Retry the payment process'
      },
      {
        action: ErrorRecoveryAction.CONTACT_SUPPORT,
        label: 'Contact Support',
        description: 'Get help if the problem continues'
      }
    ]
  },
  
  [DetailedPaymentErrorType.SERVICE_UNAVAILABLE]: {
    userMessage: 'Payment service is temporarily unavailable. Please try again later.',
    technicalMessage: 'Payment service is currently unavailable',
    severity: PaymentErrorSeverity.HIGH,
    recoverable: true,
    retryable: true,
    recoveryOptions: [
      {
        action: ErrorRecoveryAction.WAIT_AND_RETRY,
        label: 'Try Again Later',
        description: 'Wait for the service to become available',
        delay: 300
      }
    ]
  }
};

/**
 * Payment Error Handler class for comprehensive error management
 */
export class PaymentErrorHandler {
  private static instance: PaymentErrorHandler;
  private errorHistory: EnhancedPaymentError[] = [];
  private maxHistorySize = 50;

  private constructor() {}

  /**
   * Get singleton instance
   */
  public static getInstance(): PaymentErrorHandler {
    if (!PaymentErrorHandler.instance) {
      PaymentErrorHandler.instance = new PaymentErrorHandler();
    }
    return PaymentErrorHandler.instance;
  }

  /**
   * Create an enhanced payment error from a basic error
   */
  public createEnhancedError(
    error: Error | PaymentError | string,
    detailedType?: DetailedPaymentErrorType,
    context?: Record<string, any>
  ): EnhancedPaymentError {
    let baseError: PaymentError;
    let inferredDetailedType: DetailedPaymentErrorType;

    // Handle different error input types
    if (typeof error === 'string') {
      inferredDetailedType = detailedType || this.inferDetailedTypeFromMessage(error);
      baseError = {
        type: this.mapDetailedTypeToBasic(inferredDetailedType),
        message: error,
        timestamp: new Date()
      };
    } else if (error instanceof Error) {
      inferredDetailedType = detailedType || this.inferDetailedTypeFromMessage(error.message);
      baseError = {
        type: this.mapDetailedTypeToBasic(inferredDetailedType),
        message: error.message,
        timestamp: new Date()
      };
    } else {
      // It's already a PaymentError
      inferredDetailedType = detailedType || this.inferDetailedTypeFromBasic(error.type);
      baseError = error;
    }

    const errorInfo = ERROR_MESSAGES[inferredDetailedType];
    const supportCode = this.generateSupportCode(inferredDetailedType);

    const enhancedError: EnhancedPaymentError = {
      ...baseError,
      detailedType: inferredDetailedType,
      severity: errorInfo.severity,
      userMessage: errorInfo.userMessage,
      technicalMessage: errorInfo.technicalMessage,
      recoverable: errorInfo.recoverable,
      retryable: errorInfo.retryable,
      supportCode,
      context
    };

    // Add to error history
    this.addToHistory(enhancedError);

    return enhancedError;
  }

  /**
   * Get recovery options for an error
   */
  public getRecoveryOptions(error: EnhancedPaymentError): ErrorRecoveryOption[] {
    const errorInfo = ERROR_MESSAGES[error.detailedType];
    return errorInfo.recoveryOptions || [];
  }

  /**
   * Check if an error is retryable
   */
  public isRetryable(error: EnhancedPaymentError): boolean {
    return error.retryable;
  }

  /**
   * Check if an error is recoverable
   */
  public isRecoverable(error: EnhancedPaymentError): boolean {
    return error.recoverable;
  }

  /**
   * Get retry delay for an error (in seconds)
   */
  public getRetryDelay(error: EnhancedPaymentError, attemptNumber: number = 1): number {
    // Exponential backoff with jitter
    const baseDelay = error.retryAfter || 1;
    const exponentialDelay = baseDelay * Math.pow(2, attemptNumber - 1);
    const jitter = Math.random() * 0.1 * exponentialDelay;
    
    return Math.min(exponentialDelay + jitter, 300); // Max 5 minutes
  }

  /**
   * Get error history
   */
  public getErrorHistory(): EnhancedPaymentError[] {
    return [...this.errorHistory];
  }

  /**
   * Clear error history
   */
  public clearErrorHistory(): void {
    this.errorHistory = [];
  }

  /**
   * Get error statistics
   */
  public getErrorStatistics(): {
    totalErrors: number;
    errorsByType: Record<DetailedPaymentErrorType, number>;
    errorsBySeverity: Record<PaymentErrorSeverity, number>;
    retryableErrors: number;
    recoverableErrors: number;
  } {
    const stats = {
      totalErrors: this.errorHistory.length,
      errorsByType: {} as Record<DetailedPaymentErrorType, number>,
      errorsBySeverity: {} as Record<PaymentErrorSeverity, number>,
      retryableErrors: 0,
      recoverableErrors: 0
    };

    this.errorHistory.forEach(error => {
      // Count by type
      stats.errorsByType[error.detailedType] = (stats.errorsByType[error.detailedType] || 0) + 1;
      
      // Count by severity
      stats.errorsBySeverity[error.severity] = (stats.errorsBySeverity[error.severity] || 0) + 1;
      
      // Count retryable and recoverable
      if (error.retryable) stats.retryableErrors++;
      if (error.recoverable) stats.recoverableErrors++;
    });

    return stats;
  }

  /**
   * Add error to history
   */
  private addToHistory(error: EnhancedPaymentError): void {
    this.errorHistory.unshift(error);
    
    // Maintain max history size
    if (this.errorHistory.length > this.maxHistorySize) {
      this.errorHistory = this.errorHistory.slice(0, this.maxHistorySize);
    }
  }

  /**
   * Map detailed error type to basic payment error type
   */
  private mapDetailedTypeToBasic(detailedType: DetailedPaymentErrorType): PaymentErrorType {
    const mapping: Record<DetailedPaymentErrorType, PaymentErrorType> = {
      [DetailedPaymentErrorType.INVALID_API_KEY]: PaymentErrorType.CONFIGURATION_ERROR,
      [DetailedPaymentErrorType.MISSING_CONFIGURATION]: PaymentErrorType.CONFIGURATION_ERROR,
      [DetailedPaymentErrorType.ENVIRONMENT_MISMATCH]: PaymentErrorType.CONFIGURATION_ERROR,
      
      [DetailedPaymentErrorType.CONNECTION_TIMEOUT]: PaymentErrorType.NETWORK_ERROR,
      [DetailedPaymentErrorType.NETWORK_UNAVAILABLE]: PaymentErrorType.NETWORK_ERROR,
      [DetailedPaymentErrorType.SERVER_ERROR]: PaymentErrorType.NETWORK_ERROR,
      [DetailedPaymentErrorType.RATE_LIMITED]: PaymentErrorType.NETWORK_ERROR,
      
      [DetailedPaymentErrorType.INVALID_PRODUCT_ID]: PaymentErrorType.VALIDATION_ERROR,
      [DetailedPaymentErrorType.INVALID_QUANTITY]: PaymentErrorType.VALIDATION_ERROR,
      [DetailedPaymentErrorType.INVALID_EMAIL]: PaymentErrorType.VALIDATION_ERROR,
      [DetailedPaymentErrorType.MISSING_REQUIRED_FIELD]: PaymentErrorType.VALIDATION_ERROR,
      
      [DetailedPaymentErrorType.CARD_DECLINED]: PaymentErrorType.PAYMENT_DECLINED,
      [DetailedPaymentErrorType.INSUFFICIENT_FUNDS]: PaymentErrorType.PAYMENT_DECLINED,
      [DetailedPaymentErrorType.EXPIRED_CARD]: PaymentErrorType.PAYMENT_DECLINED,
      [DetailedPaymentErrorType.INVALID_CARD]: PaymentErrorType.PAYMENT_DECLINED,
      [DetailedPaymentErrorType.PAYMENT_METHOD_NOT_SUPPORTED]: PaymentErrorType.PAYMENT_DECLINED,
      
      [DetailedPaymentErrorType.SDK_NOT_LOADED]: PaymentErrorType.SDK_ERROR,
      [DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED]: PaymentErrorType.SDK_ERROR,
      [DetailedPaymentErrorType.CHECKOUT_ALREADY_OPEN]: PaymentErrorType.SDK_ERROR,
      
      [DetailedPaymentErrorType.INVALID_WEBHOOK_SIGNATURE]: PaymentErrorType.WEBHOOK_ERROR,
      [DetailedPaymentErrorType.WEBHOOK_PROCESSING_FAILED]: PaymentErrorType.WEBHOOK_ERROR,
      [DetailedPaymentErrorType.WEBHOOK_TIMEOUT]: PaymentErrorType.WEBHOOK_ERROR,
      
      [DetailedPaymentErrorType.UNKNOWN_ERROR]: PaymentErrorType.SDK_ERROR,
      [DetailedPaymentErrorType.SERVICE_UNAVAILABLE]: PaymentErrorType.NETWORK_ERROR
    };

    return mapping[detailedType] || PaymentErrorType.SDK_ERROR;
  }

  /**
   * Infer detailed error type from error message
   */
  private inferDetailedTypeFromMessage(message: string): DetailedPaymentErrorType {
    const lowerMessage = message.toLowerCase();

    // Configuration errors
    if (lowerMessage.includes('api key') || lowerMessage.includes('invalid key')) {
      return DetailedPaymentErrorType.INVALID_API_KEY;
    }
    if (lowerMessage.includes('configuration') || lowerMessage.includes('config')) {
      return DetailedPaymentErrorType.MISSING_CONFIGURATION;
    }

    // Network errors
    if (lowerMessage.includes('timeout') || lowerMessage.includes('timed out')) {
      return DetailedPaymentErrorType.CONNECTION_TIMEOUT;
    }
    if (lowerMessage.includes('network') || lowerMessage.includes('connection')) {
      return DetailedPaymentErrorType.NETWORK_UNAVAILABLE;
    }
    if (lowerMessage.includes('server error') || lowerMessage.includes('500')) {
      return DetailedPaymentErrorType.SERVER_ERROR;
    }
    if (lowerMessage.includes('rate limit') || lowerMessage.includes('too many')) {
      return DetailedPaymentErrorType.RATE_LIMITED;
    }

    // Validation errors
    if (lowerMessage.includes('product id') || lowerMessage.includes('invalid product')) {
      return DetailedPaymentErrorType.INVALID_PRODUCT_ID;
    }
    if (lowerMessage.includes('quantity')) {
      return DetailedPaymentErrorType.INVALID_QUANTITY;
    }
    if (lowerMessage.includes('email')) {
      return DetailedPaymentErrorType.INVALID_EMAIL;
    }

    // Payment errors
    if (lowerMessage.includes('declined') || lowerMessage.includes('card declined')) {
      return DetailedPaymentErrorType.CARD_DECLINED;
    }
    if (lowerMessage.includes('insufficient funds') || lowerMessage.includes('insufficient balance')) {
      return DetailedPaymentErrorType.INSUFFICIENT_FUNDS;
    }
    if (lowerMessage.includes('expired')) {
      return DetailedPaymentErrorType.EXPIRED_CARD;
    }
    if (lowerMessage.includes('invalid card')) {
      return DetailedPaymentErrorType.INVALID_CARD;
    }

    // SDK errors
    if (lowerMessage.includes('sdk') || lowerMessage.includes('not loaded')) {
      return DetailedPaymentErrorType.SDK_NOT_LOADED;
    }
    if (lowerMessage.includes('initialization') || lowerMessage.includes('initialize')) {
      return DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED;
    }
    if (lowerMessage.includes('already open') || lowerMessage.includes('checkout open')) {
      return DetailedPaymentErrorType.CHECKOUT_ALREADY_OPEN;
    }

    // Webhook errors
    if (lowerMessage.includes('webhook') && lowerMessage.includes('signature')) {
      return DetailedPaymentErrorType.INVALID_WEBHOOK_SIGNATURE;
    }
    if (lowerMessage.includes('webhook')) {
      return DetailedPaymentErrorType.WEBHOOK_PROCESSING_FAILED;
    }

    return DetailedPaymentErrorType.UNKNOWN_ERROR;
  }

  /**
   * Infer detailed error type from basic error type
   */
  private inferDetailedTypeFromBasic(basicType: PaymentErrorType): DetailedPaymentErrorType {
    switch (basicType) {
      case PaymentErrorType.CONFIGURATION_ERROR:
        return DetailedPaymentErrorType.MISSING_CONFIGURATION;
      case PaymentErrorType.NETWORK_ERROR:
        return DetailedPaymentErrorType.NETWORK_UNAVAILABLE;
      case PaymentErrorType.VALIDATION_ERROR:
        return DetailedPaymentErrorType.MISSING_REQUIRED_FIELD;
      case PaymentErrorType.PAYMENT_DECLINED:
        return DetailedPaymentErrorType.CARD_DECLINED;
      case PaymentErrorType.WEBHOOK_ERROR:
        return DetailedPaymentErrorType.WEBHOOK_PROCESSING_FAILED;
      case PaymentErrorType.SDK_ERROR:
        return DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED;
      default:
        return DetailedPaymentErrorType.UNKNOWN_ERROR;
    }
  }

  /**
   * Generate a unique support code for error tracking
   */
  private generateSupportCode(errorType: DetailedPaymentErrorType): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    const typeCode = errorType.substring(0, 3).toUpperCase();
    
    return `${typeCode}-${timestamp}-${random}`.toUpperCase();
  }
}
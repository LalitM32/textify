import type { EnhancedPaymentError } from './PaymentErrorHandler';
import { PaymentErrorHandler, ErrorRecoveryAction, type ErrorRecoveryOption } from './PaymentErrorHandler';
import { RetryManager } from './RetryManager';

/**
 * Recovery execution result
 */
export interface RecoveryResult {
  success: boolean;
  action: ErrorRecoveryAction;
  message: string;
  error?: Error;
  retryAfter?: number; // seconds
}

/**
 * Recovery context for providing additional information
 */
export interface RecoveryContext {
  operationId?: string;
  userId?: string;
  sessionId?: string;
  metadata?: Record<string, any>;
}

/**
 * Recovery action handler interface
 */
export interface RecoveryActionHandler {
  canHandle(action: ErrorRecoveryAction): boolean;
  execute(
    error: EnhancedPaymentError,
    option: ErrorRecoveryOption,
    context?: RecoveryContext
  ): Promise<RecoveryResult>;
}

/**
 * Error recovery service for automated error recovery
 */
export class ErrorRecoveryService {
  private static instance: ErrorRecoveryService;
  private errorHandler: PaymentErrorHandler;
  private retryManager: RetryManager;
  private actionHandlers: Map<ErrorRecoveryAction, RecoveryActionHandler> = new Map();
  private recoveryHistory: Array<{
    error: EnhancedPaymentError;
    action: ErrorRecoveryAction;
    result: RecoveryResult;
    timestamp: Date;
  }> = [];

  private constructor() {
    this.errorHandler = PaymentErrorHandler.getInstance();
    this.retryManager = RetryManager.getInstance();
    this.initializeDefaultHandlers();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): ErrorRecoveryService {
    if (!ErrorRecoveryService.instance) {
      ErrorRecoveryService.instance = new ErrorRecoveryService();
    }
    return ErrorRecoveryService.instance;
  }

  /**
   * Attempt to recover from an error automatically
   */
  public async attemptRecovery(
    error: EnhancedPaymentError,
    context?: RecoveryContext
  ): Promise<RecoveryResult> {
    const recoveryOptions = this.errorHandler.getRecoveryOptions(error);
    
    // Find the first auto-executable recovery option
    const autoRecoveryOption = recoveryOptions.find(option => option.autoExecute);
    
    if (!autoRecoveryOption) {
      return {
        success: false,
        action: ErrorRecoveryAction.NONE,
        message: 'No automatic recovery options available'
      };
    }

    return this.executeRecoveryAction(error, autoRecoveryOption, context);
  }

  /**
   * Execute a specific recovery action
   */
  public async executeRecoveryAction(
    error: EnhancedPaymentError,
    option: ErrorRecoveryOption,
    context?: RecoveryContext
  ): Promise<RecoveryResult> {
    const handler = this.actionHandlers.get(option.action);
    
    if (!handler) {
      const result: RecoveryResult = {
        success: false,
        action: option.action,
        message: `No handler available for recovery action: ${option.action}`
      };
      
      this.recordRecoveryAttempt(error, option.action, result);
      return result;
    }

    try {
      // Add delay if specified
      if (option.delay && option.delay > 0) {
        await this.delay(option.delay * 1000);
      }

      const result = await handler.execute(error, option, context);
      this.recordRecoveryAttempt(error, option.action, result);
      
      return result;
    } catch (handlerError) {
      const result: RecoveryResult = {
        success: false,
        action: option.action,
        message: `Recovery action failed: ${handlerError instanceof Error ? handlerError.message : 'Unknown error'}`,
        error: handlerError instanceof Error ? handlerError : new Error(String(handlerError))
      };
      
      this.recordRecoveryAttempt(error, option.action, result);
      return result;
    }
  }

  /**
   * Get available recovery options for an error
   */
  public getRecoveryOptions(error: EnhancedPaymentError): ErrorRecoveryOption[] {
    return this.errorHandler.getRecoveryOptions(error);
  }

  /**
   * Register a custom recovery action handler
   */
  public registerActionHandler(action: ErrorRecoveryAction, handler: RecoveryActionHandler): void {
    this.actionHandlers.set(action, handler);
  }

  /**
   * Get recovery history
   */
  public getRecoveryHistory(): Array<{
    error: EnhancedPaymentError;
    action: ErrorRecoveryAction;
    result: RecoveryResult;
    timestamp: Date;
  }> {
    return [...this.recoveryHistory];
  }

  /**
   * Clear recovery history
   */
  public clearRecoveryHistory(): void {
    this.recoveryHistory = [];
  }

  /**
   * Initialize default recovery action handlers
   */
  private initializeDefaultHandlers(): void {
    // Retry handler
    this.actionHandlers.set(ErrorRecoveryAction.RETRY, {
      canHandle: (action) => action === ErrorRecoveryAction.RETRY,
      execute: async (error, option, context) => {
        if (!error.retryable) {
          return {
            success: false,
            action: ErrorRecoveryAction.RETRY,
            message: 'Error is not retryable'
          };
        }

        return {
          success: true,
          action: ErrorRecoveryAction.RETRY,
          message: 'Retry action prepared - operation should be retried'
        };
      }
    });

    // Wait and retry handler
    this.actionHandlers.set(ErrorRecoveryAction.WAIT_AND_RETRY, {
      canHandle: (action) => action === ErrorRecoveryAction.WAIT_AND_RETRY,
      execute: async (error, option, context) => {
        const delay = option.delay || 5;
        
        return {
          success: true,
          action: ErrorRecoveryAction.WAIT_AND_RETRY,
          message: `Wait ${delay} seconds before retrying`,
          retryAfter: delay
        };
      }
    });

    // Refresh configuration handler
    this.actionHandlers.set(ErrorRecoveryAction.REFRESH_CONFIG, {
      canHandle: (action) => action === ErrorRecoveryAction.REFRESH_CONFIG,
      execute: async (error, option, context) => {
        try {
          // This would typically trigger a page refresh or configuration reload
          // For now, we'll just indicate that a refresh is needed
          return {
            success: true,
            action: ErrorRecoveryAction.REFRESH_CONFIG,
            message: 'Configuration refresh required - please reload the page'
          };
        } catch (refreshError) {
          return {
            success: false,
            action: ErrorRecoveryAction.REFRESH_CONFIG,
            message: 'Failed to refresh configuration',
            error: refreshError instanceof Error ? refreshError : new Error(String(refreshError))
          };
        }
      }
    });

    // Contact support handler
    this.actionHandlers.set(ErrorRecoveryAction.CONTACT_SUPPORT, {
      canHandle: (action) => action === ErrorRecoveryAction.CONTACT_SUPPORT,
      execute: async (error, option, context) => {
        // Generate support information
        const supportInfo = {
          supportCode: error.supportCode,
          errorType: error.detailedType,
          timestamp: error.timestamp.toISOString(),
          context: context?.metadata
        };

        return {
          success: true,
          action: ErrorRecoveryAction.CONTACT_SUPPORT,
          message: `Please contact support with code: ${error.supportCode}`
        };
      }
    });

    // Use alternative handler
    this.actionHandlers.set(ErrorRecoveryAction.USE_ALTERNATIVE, {
      canHandle: (action) => action === ErrorRecoveryAction.USE_ALTERNATIVE,
      execute: async (error, option, context) => {
        return {
          success: true,
          action: ErrorRecoveryAction.USE_ALTERNATIVE,
          message: 'Please try using an alternative payment method'
        };
      }
    });

    // None handler (for informational errors)
    this.actionHandlers.set(ErrorRecoveryAction.NONE, {
      canHandle: (action) => action === ErrorRecoveryAction.NONE,
      execute: async (error, option, context) => {
        return {
          success: true,
          action: ErrorRecoveryAction.NONE,
          message: option.description || 'No automatic recovery available'
        };
      }
    });
  }

  /**
   * Record a recovery attempt in history
   */
  private recordRecoveryAttempt(
    error: EnhancedPaymentError,
    action: ErrorRecoveryAction,
    result: RecoveryResult
  ): void {
    this.recoveryHistory.unshift({
      error,
      action,
      result,
      timestamp: new Date()
    });

    // Keep only the last 100 recovery attempts
    if (this.recoveryHistory.length > 100) {
      this.recoveryHistory = this.recoveryHistory.slice(0, 100);
    }
  }

  /**
   * Delay execution for specified milliseconds
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Custom recovery action handler for configuration refresh
 */
export class ConfigurationRefreshHandler implements RecoveryActionHandler {
  private configurationManager: any; // Would be injected in real implementation

  constructor(configurationManager?: any) {
    this.configurationManager = configurationManager;
  }

  canHandle(action: ErrorRecoveryAction): boolean {
    return action === ErrorRecoveryAction.REFRESH_CONFIG;
  }

  async execute(
    error: EnhancedPaymentError,
    option: ErrorRecoveryOption,
    context?: RecoveryContext
  ): Promise<RecoveryResult> {
    try {
      // Attempt to refresh configuration
      if (this.configurationManager?.resetToDefaults) {
        this.configurationManager.resetToDefaults();
      }

      // Trigger page refresh if in browser environment
      if (typeof window !== 'undefined' && window.location) {
        window.location.reload();
      }

      return {
        success: true,
        action: ErrorRecoveryAction.REFRESH_CONFIG,
        message: 'Configuration refreshed successfully'
      };
    } catch (refreshError) {
      return {
        success: false,
        action: ErrorRecoveryAction.REFRESH_CONFIG,
        message: 'Failed to refresh configuration',
        error: refreshError instanceof Error ? refreshError : new Error(String(refreshError))
      };
    }
  }
}

/**
 * Custom recovery action handler for support contact
 */
export class SupportContactHandler implements RecoveryActionHandler {
  private supportConfig: {
    email?: string;
    phone?: string;
    chatUrl?: string;
  };

  constructor(supportConfig: { email?: string; phone?: string; chatUrl?: string } = {}) {
    this.supportConfig = supportConfig;
  }

  canHandle(action: ErrorRecoveryAction): boolean {
    return action === ErrorRecoveryAction.CONTACT_SUPPORT;
  }

  async execute(
    error: EnhancedPaymentError,
    option: ErrorRecoveryOption,
    context?: RecoveryContext
  ): Promise<RecoveryResult> {
    try {
      // Prepare support information
      const supportData = {
        supportCode: error.supportCode,
        errorType: error.detailedType,
        userMessage: error.userMessage,
        technicalMessage: error.technicalMessage,
        timestamp: error.timestamp.toISOString(),
        severity: error.severity,
        context: context?.metadata,
        userId: context?.userId,
        sessionId: context?.sessionId
      };

      // In a real implementation, this might:
      // - Open a support chat widget
      // - Pre-fill a support form
      // - Send an automatic support ticket
      // - Copy error details to clipboard

      let message = `Please contact support with error code: ${error.supportCode}`;
      
      if (this.supportConfig.email) {
        message += `\nEmail: ${this.supportConfig.email}`;
      }
      
      if (this.supportConfig.phone) {
        message += `\nPhone: ${this.supportConfig.phone}`;
      }
      
      if (this.supportConfig.chatUrl) {
        message += `\nChat: ${this.supportConfig.chatUrl}`;
      }

      return {
        success: true,
        action: ErrorRecoveryAction.CONTACT_SUPPORT,
        message
      };
    } catch (contactError) {
      return {
        success: false,
        action: ErrorRecoveryAction.CONTACT_SUPPORT,
        message: 'Failed to prepare support contact information',
        error: contactError instanceof Error ? contactError : new Error(String(contactError))
      };
    }
  }
}

/**
 * Utility function to attempt automatic error recovery
 */
export async function attemptErrorRecovery(
  error: EnhancedPaymentError,
  context?: RecoveryContext
): Promise<RecoveryResult> {
  const recoveryService = ErrorRecoveryService.getInstance();
  return recoveryService.attemptRecovery(error, context);
}

/**
 * Utility function to execute a specific recovery action
 */
export async function executeRecoveryAction(
  error: EnhancedPaymentError,
  action: ErrorRecoveryAction,
  context?: RecoveryContext
): Promise<RecoveryResult> {
  const recoveryService = ErrorRecoveryService.getInstance();
  const options = recoveryService.getRecoveryOptions(error);
  const option = options.find(opt => opt.action === action);
  
  if (!option) {
    return {
      success: false,
      action,
      message: `Recovery action ${action} is not available for this error`
    };
  }
  
  return recoveryService.executeRecoveryAction(error, option, context);
}
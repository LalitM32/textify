import { DodoPayments } from 'dodopayments-checkout';
import type { 
  PaymentConfig, 
  CheckoutOptions, 
  PaymentEvent, 
  PaymentError, 
  PaymentErrorType 
} from './types';
import { PaymentErrorHandler, DetailedPaymentErrorType, type EnhancedPaymentError } from './errors/PaymentErrorHandler';
import { RetryManager, withRetry } from './errors/RetryManager';
import { ErrorRecoveryService } from './errors/ErrorRecoveryService';
import { PaymentValidator } from './validation/PaymentValidator';
import { SecurityManager } from './security/SecurityManager';

export class PaymentService {
  private config: PaymentConfig;
  private isInitialized: boolean = false;
  private dodoPayments: DodoPayments | null = null;
  private eventListeners: Map<string, (event: PaymentEvent) => void> = new Map();
  private errorHandler: PaymentErrorHandler;
  private retryManager: RetryManager;
  private recoveryService: ErrorRecoveryService;
  private validator: PaymentValidator;
  private securityManager: SecurityManager;

  constructor(config: PaymentConfig) {
    this.config = config;
    this.errorHandler = PaymentErrorHandler.getInstance();
    this.retryManager = RetryManager.getInstance();
    this.recoveryService = ErrorRecoveryService.getInstance();
    this.validator = PaymentValidator.getInstance();
    this.securityManager = SecurityManager.getInstance();
  }

  /**
   * Initialize the Dodo Payments SDK with current configuration
   */
  public async initialize(): Promise<void> {
    const operationId = `initialize-${Date.now()}`;
    
    try {
      await withRetry(async () => {
        // Validate configuration before initialization
        if (!this.validateConfiguration()) {
          throw this.errorHandler.createEnhancedError(
            'Invalid payment configuration provided',
            DetailedPaymentErrorType.MISSING_CONFIGURATION,
            { config: this.config }
          );
        }

        // Initialize the SDK
        this.dodoPayments = new DodoPayments({
          apiKey: this.config.apiKey,
          mode: this.config.mode,
          theme: this.config.theme,
          linkType: this.config.linkType
        });

        // Set up event listeners
        this.setupEventListeners();

        this.isInitialized = true;
      }, operationId, RetryManager.createSDKRetryConfig());
    } catch (error) {
      this.isInitialized = false;
      
      // Create enhanced error and attempt recovery
      const enhancedError = this.errorHandler.createEnhancedError(
        error as Error,
        DetailedPaymentErrorType.SDK_INITIALIZATION_FAILED,
        { operationId, config: this.config }
      );
      
      // Attempt automatic recovery
      await this.recoveryService.attemptRecovery(enhancedError, { operationId });
      
      throw enhancedError;
    }
  }

  /**
   * Open checkout with specified options
   */
  public async openCheckout(options: CheckoutOptions): Promise<void> {
    if (!this.isInitialized || !this.dodoPayments) {
      throw this.errorHandler.createEnhancedError(
        'Payment service not initialized. Call initialize() first.',
        DetailedPaymentErrorType.SDK_NOT_LOADED
      );
    }

    // Check if checkout is already open
    if (this.isCheckoutOpen()) {
      throw this.errorHandler.createEnhancedError(
        'Checkout is already open. Please close the existing checkout first.',
        DetailedPaymentErrorType.CHECKOUT_ALREADY_OPEN
      );
    }

    const operationId = `openCheckout-${Date.now()}`;
    
    try {
      await withRetry(async () => {
        // Validate checkout options
        this.validateCheckoutOptions(options);

        // Open checkout using the SDK
        await this.dodoPayments!.openCheckout(options);
      }, operationId, RetryManager.createNetworkRetryConfig({ maxAttempts: 2 }));
    } catch (error) {
      // Create enhanced error
      const enhancedError = this.errorHandler.createEnhancedError(
        error as Error,
        undefined,
        { operationId, options }
      );
      
      // Attempt automatic recovery
      await this.recoveryService.attemptRecovery(enhancedError, { operationId });
      
      throw enhancedError;
    }
  }

  /**
   * Close the checkout overlay
   */
  public closeCheckout(): void {
    if (this.dodoPayments) {
      this.dodoPayments.closeCheckout();
    }
  }

  /**
   * Check if checkout is currently open
   */
  public isCheckoutOpen(): boolean {
    return this.dodoPayments?.isCheckoutOpen() ?? false;
  }

  /**
   * Update configuration and reinitialize if needed
   */
  public updateConfig(config: Partial<PaymentConfig>): void {
    const wasInitialized = this.isInitialized;
    
    // Update configuration
    this.config = { ...this.config, ...config };
    
    // Reinitialize if service was previously initialized
    if (wasInitialized) {
      this.cleanup();
      this.initialize().catch(error => {
        console.error('Failed to reinitialize payment service:', error);
      });
    }
  }

  /**
   * Add event listener for payment events
   */
  public addEventListener(eventType: string, callback: (event: PaymentEvent) => void): void {
    this.eventListeners.set(eventType, callback);
  }

  /**
   * Remove event listener
   */
  public removeEventListener(eventType: string): void {
    this.eventListeners.delete(eventType);
  }

  /**
   * Get current configuration
   */
  public getConfig(): PaymentConfig {
    return { ...this.config };
  }

  /**
   * Check if service is initialized
   */
  public getIsInitialized(): boolean {
    return this.isInitialized;
  }

  /**
   * Cleanup resources and event listeners
   */
  public cleanup(): void {
    // Abort any active retry operations
    this.retryManager.abortAllRetries();
    
    if (this.dodoPayments) {
      this.dodoPayments.cleanup?.();
      this.dodoPayments = null;
    }
    this.eventListeners.clear();
    this.isInitialized = false;
  }

  /**
   * Validate payment configuration
   */
  private validateConfiguration(): boolean {
    // Perform comprehensive validation
    const validation = this.validator.validatePaymentConfig(this.config);
    
    if (!validation.isValid) {
      const errorMessages = validation.errors.map(error => error.message);
      throw this.errorHandler.createEnhancedError(
        `Configuration validation failed: ${errorMessages.join(', ')}`,
        DetailedPaymentErrorType.MISSING_CONFIGURATION,
        { 
          validationErrors: validation.errors,
          validationWarnings: validation.warnings,
          config: this.securityManager.sanitizeForLogging(this.config)
        }
      );
    }

    // Perform security audit
    const securityAudit = this.securityManager.auditSecurity(this.config);
    
    if (!securityAudit.passed) {
      const criticalIssues = securityAudit.issues.filter(issue => issue.severity === 'critical');
      if (criticalIssues.length > 0) {
        const criticalMessages = criticalIssues.map(issue => issue.message);
        throw this.errorHandler.createEnhancedError(
          `Critical security issues found: ${criticalMessages.join(', ')}`,
          DetailedPaymentErrorType.INVALID_API_KEY,
          { 
            securityAudit,
            config: this.securityManager.sanitizeForLogging(this.config)
          }
        );
      }
    }

    // Log warnings if any
    if (validation.warnings && validation.warnings.length > 0) {
      console.warn('Configuration validation warnings:', validation.warnings);
    }

    if (securityAudit.issues.length > 0) {
      console.warn('Security audit issues:', securityAudit.issues);
    }

    if (securityAudit.recommendations.length > 0) {
      console.info('Security recommendations:', securityAudit.recommendations);
    }

    return true;
  }

  /**
   * Validate checkout options
   */
  private validateCheckoutOptions(options: CheckoutOptions): void {
    const validation = this.validator.validateCheckoutOptions(options);
    
    if (!validation.isValid) {
      const firstError = validation.errors[0];
      let detailedType: DetailedPaymentErrorType;
      
      switch (firstError.code) {
        case 'MISSING_REQUIRED_FIELD':
          detailedType = DetailedPaymentErrorType.MISSING_REQUIRED_FIELD;
          break;
        case 'INVALID_PRODUCT_ID_FORMAT':
        case 'MISSING_PRODUCT_ID':
          detailedType = DetailedPaymentErrorType.INVALID_PRODUCT_ID;
          break;
        case 'INVALID_QUANTITY_VALUE':
        case 'INVALID_QUANTITY_TYPE':
          detailedType = DetailedPaymentErrorType.INVALID_QUANTITY;
          break;
        case 'INVALID_EMAIL_FORMAT':
        case 'INVALID_EMAIL_CHARACTERS':
          detailedType = DetailedPaymentErrorType.INVALID_EMAIL;
          break;
        case 'POTENTIAL_XSS_DETECTED':
        case 'POTENTIAL_SQL_INJECTION_DETECTED':
          detailedType = DetailedPaymentErrorType.INVALID_CARD; // Using as generic validation error
          break;
        default:
          detailedType = DetailedPaymentErrorType.MISSING_REQUIRED_FIELD;
      }
      
      throw this.errorHandler.createEnhancedError(
        firstError.message,
        detailedType,
        { 
          validationErrors: validation.errors,
          validationWarnings: validation.warnings,
          options: this.securityManager.sanitizeForLogging(options)
        }
      );
    }

    // Log warnings if any
    if (validation.warnings && validation.warnings.length > 0) {
      console.warn('Checkout validation warnings:', validation.warnings);
    }
  }

  /**
   * Set up event listeners for payment events
   */
  private setupEventListeners(): void {
    if (!this.dodoPayments) return;

    // Listen for checkout events
    this.dodoPayments.on('checkout.opened', (data: any) => {
      this.handlePaymentEvent({
        event_type: 'checkout.opened',
        data
      });
    });

    this.dodoPayments.on('checkout.closed', (data: any) => {
      this.handlePaymentEvent({
        event_type: 'checkout.closed',
        data
      });
    });

    this.dodoPayments.on('checkout.redirect', (data: any) => {
      this.handlePaymentEvent({
        event_type: 'checkout.redirect',
        data
      });
    });

    this.dodoPayments.on('checkout.error', (data: any) => {
      this.handlePaymentEvent({
        event_type: 'checkout.error',
        data
      });
    });
  }

  /**
   * Handle payment events and notify listeners
   */
  private handlePaymentEvent(event: PaymentEvent): void {
    // Notify specific event listeners
    const listener = this.eventListeners.get(event.event_type);
    if (listener) {
      listener(event);
    }

    // Notify global event listeners
    const globalListener = this.eventListeners.get('*');
    if (globalListener) {
      globalListener(event);
    }
  }

  /**
   * Get error handler instance for external access
   */
  public getErrorHandler(): PaymentErrorHandler {
    return this.errorHandler;
  }

  /**
   * Get retry manager instance for external access
   */
  public getRetryManager(): RetryManager {
    return this.retryManager;
  }

  /**
   * Get recovery service instance for external access
   */
  public getRecoveryService(): ErrorRecoveryService {
    return this.recoveryService;
  }

  /**
   * Get validator instance for external access
   */
  public getValidator(): PaymentValidator {
    return this.validator;
  }

  /**
   * Get security manager instance for external access
   */
  public getSecurityManager(): SecurityManager {
    return this.securityManager;
  }
}
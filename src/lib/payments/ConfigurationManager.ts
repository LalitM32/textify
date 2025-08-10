import type { PaymentConfig, PaymentError, PaymentErrorType } from './types';
import { PaymentValidator } from './validation/PaymentValidator';
import { SecurityManager } from './security/SecurityManager';
import { ConfigurationValidator } from './utils/ConfigurationValidator';

export interface EnvironmentConfig {
  development: {
    apiKey: string;
    webhookSecret: string;
    webhookUrl: string;
    mode: 'test';
  };
  production: {
    apiKey: string;
    webhookSecret: string;
    webhookUrl: string;
    mode: 'live';
  };
}

export interface PaymentFeatureFlags {
  enableSubscriptions: boolean;
  enableApplePay: boolean;
  enableGooglePay: boolean;
  enableTestMode: boolean;
  enableStrictValidation: boolean;
  enableSecurityAudit: boolean;
  enablePaymentLogging: boolean;
}

export class ConfigurationManager {
  private currentEnvironment: 'development' | 'production';
  private config: EnvironmentConfig;
  private featureFlags: PaymentFeatureFlags;
  private validator: PaymentValidator;
  private securityManager: SecurityManager;
  private configValidator: ConfigurationValidator;

  constructor() {
    this.currentEnvironment = this.detectEnvironment();
    this.config = this.loadEnvironmentConfig();
    this.featureFlags = this.loadFeatureFlags();
    this.validator = PaymentValidator.getInstance();
    this.securityManager = SecurityManager.getInstance();
    this.configValidator = ConfigurationValidator.getInstance();
  }

  /**
   * Get the current payment configuration based on environment
   */
  public getPaymentConfig(): PaymentConfig {
    const envConfig = this.config[this.currentEnvironment];
    
    return {
      mode: envConfig.mode,
      theme: 'light', // Default theme, can be overridden
      linkType: 'dynamic', // Default link type, can be overridden
      apiKey: envConfig.apiKey,
      webhookSecret: envConfig.webhookSecret
    };
  }

  /**
   * Set the environment mode (test/live)
   */
  public setEnvironment(mode: 'test' | 'live'): void {
    if (mode === 'test') {
      this.currentEnvironment = 'development';
    } else {
      this.currentEnvironment = 'production';
    }
  }

  /**
   * Get current environment
   */
  public getCurrentEnvironment(): 'development' | 'production' {
    return this.currentEnvironment;
  }

  /**
   * Get current mode (test/live)
   */
  public getCurrentMode(): 'test' | 'live' {
    return this.config[this.currentEnvironment].mode;
  }

  /**
   * Validate that API keys are properly configured
   */
  public validateApiKeys(): boolean {
    try {
      const paymentConfig = this.getPaymentConfig();
      const validation = this.validator.validatePaymentConfig(paymentConfig);
      
      if (!validation.isValid) {
        console.error('API key validation failed:', validation.errors);
        return false;
      }

      // Perform security audit
      const securityAudit = this.securityManager.auditSecurity(paymentConfig);
      if (!securityAudit.passed) {
        const criticalIssues = securityAudit.issues.filter(issue => issue.severity === 'critical');
        if (criticalIssues.length > 0) {
          console.error('Critical security issues found:', criticalIssues);
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error('API key validation error:', error);
      return false;
    }
  }

  /**
   * Get the webhook secret for the current environment
   */
  public getWebhookSecret(): string {
    return this.config[this.currentEnvironment].webhookSecret;
  }

  /**
   * Get the webhook URL for the current environment
   */
  public getWebhookUrl(): string {
    return this.config[this.currentEnvironment].webhookUrl;
  }

  /**
   * Get feature flags configuration
   */
  public getFeatureFlags(): PaymentFeatureFlags {
    return { ...this.featureFlags };
  }

  /**
   * Check if a specific feature is enabled
   */
  public isFeatureEnabled(feature: keyof PaymentFeatureFlags): boolean {
    return this.featureFlags[feature];
  }

  /**
   * Update feature flags
   */
  public updateFeatureFlags(flags: Partial<PaymentFeatureFlags>): void {
    this.featureFlags = {
      ...this.featureFlags,
      ...flags
    };
  }

  /**
   * Get API key for the current environment
   */
  public getApiKey(): string {
    return this.config[this.currentEnvironment].apiKey;
  }

  /**
   * Update configuration for a specific environment
   */
  public updateEnvironmentConfig(
    environment: 'development' | 'production',
    config: Partial<EnvironmentConfig['development']>
  ): void {
    this.config[environment] = {
      ...this.config[environment],
      ...config
    };
  }

  /**
   * Get configuration for all environments
   */
  public getAllEnvironmentConfigs(): EnvironmentConfig {
    return { ...this.config };
  }

  /**
   * Validate configuration for a specific environment
   */
  public validateEnvironmentConfig(environment: 'development' | 'production'): boolean {
    const envConfig = this.config[environment];
    
    if (!envConfig) {
      return false;
    }

    // Create temporary payment config for validation
    const tempConfig: PaymentConfig = {
      mode: envConfig.mode,
      theme: 'light',
      linkType: 'dynamic',
      apiKey: envConfig.apiKey,
      webhookSecret: envConfig.webhookSecret
    };

    const validation = this.validator.validatePaymentConfig(tempConfig);
    return validation.isValid;
  }

  /**
   * Get configuration errors for debugging
   */
  public getConfigurationErrors(): string[] {
    const paymentConfig = this.getPaymentConfig();
    const validation = this.validator.validatePaymentConfig(paymentConfig);
    
    if (validation.isValid) {
      return [];
    }

    return validation.errors.map(error => 
      `${error.field}: ${error.message} (${error.code})`
    );
  }

  /**
   * Reset configuration to defaults
   */
  public resetToDefaults(): void {
    this.config = this.loadEnvironmentConfig();
    this.currentEnvironment = this.detectEnvironment();
  }

  /**
   * Check if running in development mode
   */
  public isDevelopment(): boolean {
    return this.currentEnvironment === 'development';
  }

  /**
   * Check if running in production mode
   */
  public isProduction(): boolean {
    return this.currentEnvironment === 'production';
  }

  /**
   * Detect the current environment based on various indicators
   */
  private detectEnvironment(): 'development' | 'production' {
    // Check NODE_ENV
    if (import.meta.env.NODE_ENV === 'production') {
      return 'production';
    }

    // Check VITE_DODO_PAYMENTS_MODE
    if (import.meta.env.VITE_DODO_PAYMENTS_MODE === 'live') {
      return 'production';
    }

    // Check if we're in development mode
    if (import.meta.env.DEV) {
      return 'development';
    }

    // Default to development for safety
    return 'development';
  }

  /**
   * Load environment configuration from environment variables
   */
  private loadEnvironmentConfig(): EnvironmentConfig {
    return {
      development: {
        apiKey: import.meta.env.VITE_DODO_PAYMENTS_API_KEY_TEST || '',
        webhookSecret: import.meta.env.VITE_DODO_PAYMENTS_WEBHOOK_SECRET_TEST || import.meta.env.VITE_DODO_PAYMENTS_WEBHOOK_SECRET || '',
        webhookUrl: import.meta.env.VITE_WEBHOOK_HANDLER_URL_DEV || 'http://localhost:54321/functions/v1/dodo-webhook-handler',
        mode: 'test'
      },
      production: {
        apiKey: import.meta.env.VITE_DODO_PAYMENTS_API_KEY_LIVE || '',
        webhookSecret: import.meta.env.VITE_DODO_PAYMENTS_WEBHOOK_SECRET_LIVE || import.meta.env.VITE_DODO_PAYMENTS_WEBHOOK_SECRET || '',
        webhookUrl: import.meta.env.VITE_WEBHOOK_HANDLER_URL_PROD || `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/dodo-webhook-handler`,
        mode: 'live'
      }
    };
  }

  /**
   * Load feature flags from environment variables
   */
  private loadFeatureFlags(): PaymentFeatureFlags {
    return {
      enableSubscriptions: this.parseBooleanEnv('VITE_ENABLE_SUBSCRIPTIONS', true),
      enableApplePay: this.parseBooleanEnv('VITE_ENABLE_APPLE_PAY', true),
      enableGooglePay: this.parseBooleanEnv('VITE_ENABLE_GOOGLE_PAY', true),
      enableTestMode: this.parseBooleanEnv('VITE_ENABLE_TEST_MODE', true),
      enableStrictValidation: this.parseBooleanEnv('VITE_ENABLE_STRICT_VALIDATION', false),
      enableSecurityAudit: this.parseBooleanEnv('VITE_ENABLE_SECURITY_AUDIT', true),
      enablePaymentLogging: this.parseBooleanEnv('VITE_ENABLE_PAYMENT_LOGGING', true)
    };
  }

  /**
   * Parse boolean environment variable with default value
   */
  private parseBooleanEnv(key: string, defaultValue: boolean): boolean {
    const value = import.meta.env[key];
    if (value === undefined || value === null) {
      return defaultValue;
    }
    return value.toLowerCase() === 'true';
  }

  /**
   * Get security audit for current configuration
   */
  public getSecurityAudit(): any {
    const paymentConfig = this.getPaymentConfig();
    return this.securityManager.auditSecurity(paymentConfig);
  }

  /**
   * Get validation details for current configuration
   */
  public getValidationDetails(): any {
    const paymentConfig = this.getPaymentConfig();
    return this.validator.validatePaymentConfig(paymentConfig);
  }

  /**
   * Get comprehensive configuration validation
   */
  public getComprehensiveValidation() {
    return this.configValidator.validateEnvironmentConfig(this.config);
  }

  /**
   * Get feature flags validation
   */
  public getFeatureFlagsValidation() {
    return this.configValidator.validateFeatureFlags(this.featureFlags);
  }

  /**
   * Get configuration recommendations
   */
  public getConfigurationRecommendations(): string[] {
    return this.configValidator.getConfigurationRecommendations(this.config, this.featureFlags);
  }

  /**
   * Check for common configuration mistakes
   */
  public checkCommonMistakes(): string[] {
    return this.configValidator.checkCommonMistakes(this.config);
  }

  /**
   * Create a standardized configuration error
   */
  private createError(type: PaymentErrorType, message: string, code?: string, details?: Record<string, any>): PaymentError {
    return {
      type,
      message,
      code,
      details,
      timestamp: new Date()
    };
  }
}
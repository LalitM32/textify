import type { EnvironmentConfig, PaymentFeatureFlags } from '../ConfigurationManager';

export interface ConfigurationValidationResult {
  isValid: boolean;
  errors: ConfigurationValidationError[];
  warnings: ConfigurationValidationWarning[];
}

export interface ConfigurationValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
  code: string;
}

export interface ConfigurationValidationWarning {
  field: string;
  message: string;
  recommendation: string;
}

export class ConfigurationValidator {
  private static instance: ConfigurationValidator;

  public static getInstance(): ConfigurationValidator {
    if (!ConfigurationValidator.instance) {
      ConfigurationValidator.instance = new ConfigurationValidator();
    }
    return ConfigurationValidator.instance;
  }

  /**
   * Validate complete environment configuration
   */
  public validateEnvironmentConfig(config: EnvironmentConfig): ConfigurationValidationResult {
    const errors: ConfigurationValidationError[] = [];
    const warnings: ConfigurationValidationWarning[] = [];

    // Validate development environment
    const devValidation = this.validateEnvironment(config.development, 'development');
    errors.push(...devValidation.errors);
    warnings.push(...devValidation.warnings);

    // Validate production environment
    const prodValidation = this.validateEnvironment(config.production, 'production');
    errors.push(...prodValidation.errors);
    warnings.push(...prodValidation.warnings);

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate feature flags configuration
   */
  public validateFeatureFlags(flags: PaymentFeatureFlags): ConfigurationValidationResult {
    const errors: ConfigurationValidationError[] = [];
    const warnings: ConfigurationValidationWarning[] = [];

    // Check for conflicting feature flags
    if (flags.enableTestMode && !flags.enableStrictValidation) {
      warnings.push({
        field: 'enableStrictValidation',
        message: 'Test mode is enabled but strict validation is disabled',
        recommendation: 'Enable strict validation for better security in test mode'
      });
    }

    // Check security-related flags
    if (!flags.enableSecurityAudit) {
      warnings.push({
        field: 'enableSecurityAudit',
        message: 'Security audit is disabled',
        recommendation: 'Enable security audit for better security monitoring'
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate a single environment configuration
   */
  private validateEnvironment(
    envConfig: EnvironmentConfig['development'] | EnvironmentConfig['production'],
    environment: string
  ): { errors: ConfigurationValidationError[]; warnings: ConfigurationValidationWarning[] } {
    const errors: ConfigurationValidationError[] = [];
    const warnings: ConfigurationValidationWarning[] = [];

    // Validate API key
    if (!envConfig.apiKey) {
      errors.push({
        field: `${environment}.apiKey`,
        message: 'API key is required',
        severity: 'error',
        code: 'MISSING_API_KEY'
      });
    } else if (!this.isValidApiKeyFormat(envConfig.apiKey, envConfig.mode)) {
      errors.push({
        field: `${environment}.apiKey`,
        message: `Invalid API key format for ${envConfig.mode} mode`,
        severity: 'error',
        code: 'INVALID_API_KEY_FORMAT'
      });
    }

    // Validate webhook secret
    if (!envConfig.webhookSecret) {
      errors.push({
        field: `${environment}.webhookSecret`,
        message: 'Webhook secret is required',
        severity: 'error',
        code: 'MISSING_WEBHOOK_SECRET'
      });
    } else if (!this.isValidWebhookSecretFormat(envConfig.webhookSecret)) {
      warnings.push({
        field: `${environment}.webhookSecret`,
        message: 'Webhook secret format may be invalid',
        recommendation: 'Ensure webhook secret starts with "whsec_"'
      });
    }

    // Validate webhook URL
    if (!envConfig.webhookUrl) {
      errors.push({
        field: `${environment}.webhookUrl`,
        message: 'Webhook URL is required',
        severity: 'error',
        code: 'MISSING_WEBHOOK_URL'
      });
    } else if (!this.isValidUrl(envConfig.webhookUrl)) {
      errors.push({
        field: `${environment}.webhookUrl`,
        message: 'Invalid webhook URL format',
        severity: 'error',
        code: 'INVALID_WEBHOOK_URL'
      });
    }

    // Environment-specific validations
    if (environment === 'production') {
      if (envConfig.mode !== 'live') {
        errors.push({
          field: `${environment}.mode`,
          message: 'Production environment must use live mode',
          severity: 'error',
          code: 'INVALID_PRODUCTION_MODE'
        });
      }

      if (envConfig.webhookUrl.includes('localhost')) {
        errors.push({
          field: `${environment}.webhookUrl`,
          message: 'Production webhook URL cannot use localhost',
          severity: 'error',
          code: 'LOCALHOST_IN_PRODUCTION'
        });
      }
    }

    return { errors, warnings };
  }

  /**
   * Validate API key format
   */
  private isValidApiKeyFormat(apiKey: string, mode: 'test' | 'live'): boolean {
    if (mode === 'test') {
      return apiKey.startsWith('test_pk_') || apiKey.startsWith('pk_test_');
    } else {
      return apiKey.startsWith('live_pk_') || apiKey.startsWith('pk_live_');
    }
  }

  /**
   * Validate webhook secret format
   */
  private isValidWebhookSecretFormat(secret: string): boolean {
    return secret.startsWith('whsec_') && secret.length > 20;
  }

  /**
   * Validate URL format
   */
  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get configuration recommendations
   */
  public getConfigurationRecommendations(
    config: EnvironmentConfig,
    flags: PaymentFeatureFlags
  ): string[] {
    const recommendations: string[] = [];

    // Security recommendations
    if (!flags.enableStrictValidation) {
      recommendations.push('Enable strict validation for enhanced security');
    }

    if (!flags.enableSecurityAudit) {
      recommendations.push('Enable security audit for continuous monitoring');
    }

    // Performance recommendations
    if (!flags.enablePaymentLogging) {
      recommendations.push('Enable payment logging for better debugging and monitoring');
    }

    // Environment-specific recommendations
    if (config.development.webhookUrl.includes('localhost') && config.production.webhookUrl.includes('localhost')) {
      recommendations.push('Configure proper production webhook URLs');
    }

    return recommendations;
  }

  /**
   * Check for common configuration mistakes
   */
  public checkCommonMistakes(config: EnvironmentConfig): string[] {
    const mistakes: string[] = [];

    // Check if using same keys for dev and prod
    if (config.development.apiKey === config.production.apiKey && config.development.apiKey) {
      mistakes.push('Using the same API key for development and production');
    }

    // Check if using test keys in production
    if (config.production.apiKey.startsWith('test_pk_') || config.production.apiKey.startsWith('pk_test_')) {
      mistakes.push('Using test API key in production environment');
    }

    // Check if using live keys in development
    if (config.development.apiKey.startsWith('live_pk_') || config.development.apiKey.startsWith('pk_live_')) {
      mistakes.push('Using live API key in development environment');
    }

    return mistakes;
  }
}
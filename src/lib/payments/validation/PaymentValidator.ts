import { PaymentErrorHandler, DetailedPaymentErrorType } from '../errors/PaymentErrorHandler';
import type { PaymentConfig, CheckoutOptions, PaymentProduct } from '../types';
import { InputSanitizer } from './InputSanitizer';
import { ParameterValidator } from './ParameterValidator';

/**
 * Validation result interface
 */
export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings?: ValidationWarning[];
}

/**
 * Validation error interface
 */
export interface ValidationError {
  field: string;
  message: string;
  code: string;
  severity: 'error' | 'warning';
  value?: any;
}

/**
 * Validation warning interface
 */
export interface ValidationWarning {
  field: string;
  message: string;
  code: string;
  value?: any;
}

/**
 * Validation rules interface
 */
export interface ValidationRules {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  min?: number;
  max?: number;
  custom?: (value: any) => boolean | string;
}

/**
 * Security validation options
 */
export interface SecurityValidationOptions {
  enableSanitization: boolean;
  enableXSSProtection: boolean;
  enableSQLInjectionProtection: boolean;
  maxStringLength: number;
  allowedCharacters?: RegExp;
  blockedPatterns?: RegExp[];
}

/**
 * Default security validation options
 */
const DEFAULT_SECURITY_OPTIONS: SecurityValidationOptions = {
  enableSanitization: true,
  enableXSSProtection: true,
  enableSQLInjectionProtection: true,
  maxStringLength: 1000,
  allowedCharacters: /[a-zA-Z0-9\s\-_@.+()[\]{}:;,!?'"\/\\]/g,
  blockedPatterns: [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, // Script tags
    /javascript:/gi, // JavaScript protocol
    /on\w+\s*=/gi, // Event handlers
    /expression\s*\(/gi, // CSS expressions
    /vbscript:/gi, // VBScript protocol
    /data:text\/html/gi, // Data URLs with HTML
    // Removed SQL injection patterns for API key validation
    // These will be checked separately for user input fields
  ]
};

/**
 * Payment validation class for comprehensive input validation and security
 */
export class PaymentValidator {
  private static instance: PaymentValidator;
  private errorHandler: PaymentErrorHandler;
  private securityOptions: SecurityValidationOptions;
  private inputSanitizer: InputSanitizer;
  private parameterValidator: ParameterValidator;

  private constructor(securityOptions?: Partial<SecurityValidationOptions>) {
    this.errorHandler = PaymentErrorHandler.getInstance();
    this.securityOptions = { ...DEFAULT_SECURITY_OPTIONS, ...securityOptions };
    this.inputSanitizer = InputSanitizer.getInstance();
    this.parameterValidator = ParameterValidator.getInstance();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(securityOptions?: Partial<SecurityValidationOptions>): PaymentValidator {
    if (!PaymentValidator.instance) {
      PaymentValidator.instance = new PaymentValidator(securityOptions);
    }
    return PaymentValidator.instance;
  }

  /**
   * Validate payment configuration
   */
  public validatePaymentConfig(config: PaymentConfig): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Validate API key
    const apiKeyValidation = this.validateApiKey(config.apiKey, config.mode);
    if (!apiKeyValidation.isValid) {
      errors.push(...apiKeyValidation.errors);
    }

    // Validate mode
    if (!this.validateEnum(config.mode, ['test', 'live'])) {
      errors.push({
        field: 'mode',
        message: 'Mode must be either "test" or "live"',
        code: 'INVALID_MODE',
        severity: 'error',
        value: config.mode
      });
    }

    // Validate theme
    if (!this.validateEnum(config.theme, ['light', 'dark'])) {
      errors.push({
        field: 'theme',
        message: 'Theme must be either "light" or "dark"',
        code: 'INVALID_THEME',
        severity: 'error',
        value: config.theme
      });
    }

    // Validate link type
    if (!this.validateEnum(config.linkType, ['static', 'dynamic'])) {
      errors.push({
        field: 'linkType',
        message: 'Link type must be either "static" or "dynamic"',
        code: 'INVALID_LINK_TYPE',
        severity: 'error',
        value: config.linkType
      });
    }

    // Validate webhook secret
    const webhookSecretValidation = this.validateWebhookSecret(config.webhookSecret);
    if (!webhookSecretValidation.isValid) {
      errors.push(...webhookSecretValidation.errors);
    }

    // Security validation
    const securityValidation = this.validateConfigSecurity(config);
    if (!securityValidation.isValid) {
      errors.push(...securityValidation.errors);
    }
    if (securityValidation.warnings) {
      warnings.push(...securityValidation.warnings);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Validate checkout options with enhanced security and sanitization
   */
  public validateCheckoutOptions(options: CheckoutOptions): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Use enhanced parameter validation
    const parameterValidation = this.parameterValidator.validateCheckoutOptions(options);
    
    // Convert parameter validation errors to our format
    parameterValidation.errors.forEach(error => {
      errors.push({
        field: error.field,
        message: error.message,
        code: error.code,
        severity: error.severity,
        value: error.value
      });
    });

    // Convert parameter validation warnings to our format
    parameterValidation.warnings.forEach(warning => {
      warnings.push({
        field: warning.field,
        message: warning.message,
        code: warning.code,
        value: warning.value
      });
    });

    // Additional legacy validations for backward compatibility
    if (!options.products && !options.paymentLink) {
      errors.push({
        field: 'products|paymentLink',
        message: 'Either products or paymentLink must be provided',
        code: 'MISSING_REQUIRED_FIELD',
        severity: 'error'
      });
    }

    // Enhanced security validation
    const securityValidation = this.validateCheckoutSecurity(options);
    if (!securityValidation.isValid) {
      errors.push(...securityValidation.errors);
    }
    if (securityValidation.warnings) {
      warnings.push(...securityValidation.warnings);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Validate API key
   */
  private validateApiKey(apiKey: string, mode: 'test' | 'live'): ValidationResult {
    const errors: ValidationError[] = [];

    // Check if API key is provided
    if (!apiKey || apiKey.trim() === '') {
      errors.push({
        field: 'apiKey',
        message: 'API key is required',
        code: 'MISSING_API_KEY',
        severity: 'error'
      });
      return { isValid: false, errors };
    }

    // Check minimum length
    if (apiKey.length < 10) {
      errors.push({
        field: 'apiKey',
        message: 'API key must be at least 10 characters long',
        code: 'API_KEY_TOO_SHORT',
        severity: 'error',
        value: apiKey.length
      });
    }

    // Check maximum length
    if (apiKey.length > 200) {
      errors.push({
        field: 'apiKey',
        message: 'API key must not exceed 200 characters',
        code: 'API_KEY_TOO_LONG',
        severity: 'error',
        value: apiKey.length
      });
    }

    // Validate Dodo Payments API key format - more flexible approach
    const dodoApiKeyPattern = /^[a-zA-Z0-9._-]+$/; // Allow alphanumeric, dots, underscores, hyphens
    if (!dodoApiKeyPattern.test(apiKey)) {
      errors.push({
        field: 'apiKey',
        message: 'API key contains invalid characters. Only alphanumeric characters, dots, underscores, and hyphens are allowed',
        code: 'INVALID_API_KEY_FORMAT',
        severity: 'error',
        value: apiKey.substring(0, 10) + '...'
      });
    }

    // Check for obviously malicious patterns (but be more lenient)
    const maliciousPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, // Script tags
      /javascript:/gi, // JavaScript protocol
      /on\w+\s*=/gi, // Event handlers
      /(union|select|insert|update|delete|drop|create|alter|exec|execute)\s+/gi, // SQL keywords
    ];

    const hasMaliciousPattern = maliciousPatterns.some(pattern => pattern.test(apiKey));
    if (hasMaliciousPattern) {
      errors.push({
        field: 'apiKey',
        message: 'API key contains potentially malicious patterns',
        code: 'MALICIOUS_API_KEY_PATTERN',
        severity: 'error'
      });
    }

    // Warn about mode mismatch but don't fail validation (since Dodo Payments may use different prefixes)
    if (mode === 'test' && apiKey.toLowerCase().includes('live')) {
      // Only add warning, don't fail validation
      // This will be handled in the warnings section
    }

    if (mode === 'live' && apiKey.toLowerCase().includes('test')) {
      // Only add warning, don't fail validation
      // This will be handled in the warnings section
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate webhook secret
   */
  private validateWebhookSecret(webhookSecret: string): ValidationResult {
    const errors: ValidationError[] = [];

    if (!webhookSecret || webhookSecret.trim() === '') {
      errors.push({
        field: 'webhookSecret',
        message: 'Webhook secret is required',
        code: 'MISSING_WEBHOOK_SECRET',
        severity: 'error'
      });
      return { isValid: false, errors };
    }

    // Sanitize webhook secret
    const sanitizedSecret = this.sanitizeString(webhookSecret);
    if (sanitizedSecret !== webhookSecret) {
      errors.push({
        field: 'webhookSecret',
        message: 'Webhook secret contains invalid characters',
        code: 'INVALID_WEBHOOK_SECRET_FORMAT',
        severity: 'error'
      });
    }

    // Check minimum length for security
    if (webhookSecret.length < 16) {
      errors.push({
        field: 'webhookSecret',
        message: 'Webhook secret must be at least 16 characters long for security',
        code: 'WEBHOOK_SECRET_TOO_SHORT',
        severity: 'error',
        value: webhookSecret.length
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate products array
   */
  private validateProducts(products: PaymentProduct[]): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    if (!Array.isArray(products)) {
      errors.push({
        field: 'products',
        message: 'Products must be an array',
        code: 'INVALID_PRODUCTS_TYPE',
        severity: 'error',
        value: typeof products
      });
      return { isValid: false, errors };
    }

    if (products.length === 0) {
      errors.push({
        field: 'products',
        message: 'At least one product is required',
        code: 'EMPTY_PRODUCTS_ARRAY',
        severity: 'error'
      });
      return { isValid: false, errors };
    }

    if (products.length > 100) {
      errors.push({
        field: 'products',
        message: 'Maximum 100 products allowed per checkout',
        code: 'TOO_MANY_PRODUCTS',
        severity: 'error',
        value: products.length
      });
    }

    // Validate each product
    products.forEach((product, index) => {
      const productValidation = this.validateProduct(product, index);
      if (!productValidation.isValid) {
        errors.push(...productValidation.errors);
      }
      if (productValidation.warnings) {
        warnings.push(...productValidation.warnings);
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Validate individual product
   */
  private validateProduct(product: PaymentProduct, index: number): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Validate product ID
    if (!product.productId || product.productId.trim() === '') {
      errors.push({
        field: `products[${index}].productId`,
        message: 'Product ID is required',
        code: 'MISSING_PRODUCT_ID',
        severity: 'error'
      });
    } else {
      // Sanitize product ID
      const sanitizedProductId = this.sanitizeString(product.productId);
      if (sanitizedProductId !== product.productId) {
        errors.push({
          field: `products[${index}].productId`,
          message: 'Product ID contains invalid characters',
          code: 'INVALID_PRODUCT_ID_FORMAT',
          severity: 'error',
          value: product.productId
        });
      }

      // Validate product ID format
      if (product.productId.length > 100) {
        errors.push({
          field: `products[${index}].productId`,
          message: 'Product ID must not exceed 100 characters',
          code: 'PRODUCT_ID_TOO_LONG',
          severity: 'error',
          value: product.productId.length
        });
      }
    }

    // Validate quantity
    if (typeof product.quantity !== 'number') {
      errors.push({
        field: `products[${index}].quantity`,
        message: 'Product quantity must be a number',
        code: 'INVALID_QUANTITY_TYPE',
        severity: 'error',
        value: typeof product.quantity
      });
    } else {
      if (product.quantity <= 0) {
        errors.push({
          field: `products[${index}].quantity`,
          message: 'Product quantity must be greater than 0',
          code: 'INVALID_QUANTITY_VALUE',
          severity: 'error',
          value: product.quantity
        });
      }

      if (product.quantity > 10000) {
        errors.push({
          field: `products[${index}].quantity`,
          message: 'Product quantity must not exceed 10,000',
          code: 'QUANTITY_TOO_HIGH',
          severity: 'error',
          value: product.quantity
        });
      }

      if (!Number.isInteger(product.quantity)) {
        errors.push({
          field: `products[${index}].quantity`,
          message: 'Product quantity must be a whole number',
          code: 'QUANTITY_NOT_INTEGER',
          severity: 'error',
          value: product.quantity
        });
      }
    }

    // Validate optional fields
    if (product.name !== undefined) {
      const nameValidation = this.validateString(product.name, {
        maxLength: 200,
        required: false
      });
      if (!nameValidation.isValid) {
        errors.push(...nameValidation.errors.map(error => ({
          ...error,
          field: `products[${index}].name`
        })));
      }
    }

    if (product.description !== undefined) {
      const descriptionValidation = this.validateString(product.description, {
        maxLength: 1000,
        required: false
      });
      if (!descriptionValidation.isValid) {
        errors.push(...descriptionValidation.errors.map(error => ({
          ...error,
          field: `products[${index}].description`
        })));
      }
    }

    if (product.price !== undefined) {
      if (typeof product.price !== 'number' || product.price < 0) {
        errors.push({
          field: `products[${index}].price`,
          message: 'Product price must be a non-negative number',
          code: 'INVALID_PRICE',
          severity: 'error',
          value: product.price
        });
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Validate payment link
   */
  private validatePaymentLink(paymentLink: string): ValidationResult {
    const errors: ValidationError[] = [];

    if (!paymentLink || paymentLink.trim() === '') {
      errors.push({
        field: 'paymentLink',
        message: 'Payment link cannot be empty',
        code: 'EMPTY_PAYMENT_LINK',
        severity: 'error'
      });
      return { isValid: false, errors };
    }

    // Sanitize payment link
    const sanitizedLink = this.sanitizeString(paymentLink);
    if (sanitizedLink !== paymentLink) {
      errors.push({
        field: 'paymentLink',
        message: 'Payment link contains invalid characters',
        code: 'INVALID_PAYMENT_LINK_FORMAT',
        severity: 'error',
        value: paymentLink
      });
    }

    // Validate URL format
    const urlValidation = this.validateUrl(paymentLink);
    if (!urlValidation.isValid) {
      errors.push(...urlValidation.errors.map(error => ({
        ...error,
        field: 'paymentLink'
      })));
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate email address
   */
  private validateEmail(email: string): ValidationResult {
    const errors: ValidationError[] = [];

    if (!email || email.trim() === '') {
      errors.push({
        field: 'email',
        message: 'Email address is required',
        code: 'MISSING_EMAIL',
        severity: 'error'
      });
      return { isValid: false, errors };
    }

    // Sanitize email
    const sanitizedEmail = this.sanitizeString(email);
    if (sanitizedEmail !== email) {
      errors.push({
        field: 'email',
        message: 'Email address contains invalid characters',
        code: 'INVALID_EMAIL_CHARACTERS',
        severity: 'error',
        value: email
      });
    }

    // Validate email format
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    if (!emailRegex.test(email)) {
      errors.push({
        field: 'email',
        message: 'Invalid email address format',
        code: 'INVALID_EMAIL_FORMAT',
        severity: 'error',
        value: email
      });
    }

    // Check email length
    if (email.length > 254) {
      errors.push({
        field: 'email',
        message: 'Email address must not exceed 254 characters',
        code: 'EMAIL_TOO_LONG',
        severity: 'error',
        value: email.length
      });
    }

    // Check for suspicious patterns
    const suspiciousPatterns = [
      /\+.*\+/, // Multiple plus signs
      /\.{2,}/, // Multiple consecutive dots
      /@.*@/, // Multiple @ symbols
      /^\./, // Starting with dot
      /\.$/, // Ending with dot
    ];

    if (suspiciousPatterns.some(pattern => pattern.test(email))) {
      errors.push({
        field: 'email',
        message: 'Email address contains suspicious patterns',
        code: 'SUSPICIOUS_EMAIL_PATTERN',
        severity: 'error',
        value: email
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate URL
   */
  private validateUrl(url: string): ValidationResult {
    const errors: ValidationError[] = [];

    if (!url || url.trim() === '') {
      errors.push({
        field: 'url',
        message: 'URL is required',
        code: 'MISSING_URL',
        severity: 'error'
      });
      return { isValid: false, errors };
    }

    // Sanitize URL
    const sanitizedUrl = this.sanitizeString(url);
    if (sanitizedUrl !== url) {
      errors.push({
        field: 'url',
        message: 'URL contains invalid characters',
        code: 'INVALID_URL_CHARACTERS',
        severity: 'error',
        value: url
      });
    }

    // Validate URL format
    try {
      const urlObj = new URL(url);
      
      // Check protocol
      if (!['http:', 'https:'].includes(urlObj.protocol)) {
        errors.push({
          field: 'url',
          message: 'URL must use HTTP or HTTPS protocol',
          code: 'INVALID_URL_PROTOCOL',
          severity: 'error',
          value: urlObj.protocol
        });
      }

      // Check for suspicious patterns
      if (urlObj.hostname.includes('localhost') || urlObj.hostname.includes('127.0.0.1')) {
        errors.push({
          field: 'url',
          message: 'Localhost URLs are not allowed',
          code: 'LOCALHOST_URL_NOT_ALLOWED',
          severity: 'error',
          value: urlObj.hostname
        });
      }

    } catch (error) {
      errors.push({
        field: 'url',
        message: 'Invalid URL format',
        code: 'INVALID_URL_FORMAT',
        severity: 'error',
        value: url
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate query parameters
   */
  private validateQueryParams(queryParams: Record<string, string>): ValidationResult {
    const errors: ValidationError[] = [];

    if (typeof queryParams !== 'object' || queryParams === null) {
      errors.push({
        field: 'queryParams',
        message: 'Query parameters must be an object',
        code: 'INVALID_QUERY_PARAMS_TYPE',
        severity: 'error',
        value: typeof queryParams
      });
      return { isValid: false, errors };
    }

    // Validate each query parameter
    Object.entries(queryParams).forEach(([key, value]) => {
      // Validate key
      const keyValidation = this.validateString(key, {
        required: true,
        maxLength: 100,
        pattern: /^[a-zA-Z0-9_-]+$/
      });
      if (!keyValidation.isValid) {
        errors.push(...keyValidation.errors.map(error => ({
          ...error,
          field: `queryParams.${key}`,
          message: `Query parameter key "${key}": ${error.message}`
        })));
      }

      // Validate value
      const valueValidation = this.validateString(value, {
        required: false,
        maxLength: 500
      });
      if (!valueValidation.isValid) {
        errors.push(...valueValidation.errors.map(error => ({
          ...error,
          field: `queryParams.${key}`,
          message: `Query parameter value for "${key}": ${error.message}`
        })));
      }
    });

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate string with rules
   */
  private validateString(value: string, rules: ValidationRules): ValidationResult {
    const errors: ValidationError[] = [];

    // Check if required
    if (rules.required && (!value || value.trim() === '')) {
      errors.push({
        field: 'value',
        message: 'Value is required',
        code: 'REQUIRED_FIELD_MISSING',
        severity: 'error'
      });
      return { isValid: false, errors };
    }

    // Skip other validations if value is empty and not required
    if (!value && !rules.required) {
      return { isValid: true, errors: [] };
    }

    // Sanitize string
    const sanitizedValue = this.sanitizeString(value);
    if (sanitizedValue !== value) {
      errors.push({
        field: 'value',
        message: 'Value contains invalid characters',
        code: 'INVALID_CHARACTERS',
        severity: 'error',
        value
      });
    }

    // Check length constraints
    if (rules.minLength && value.length < rules.minLength) {
      errors.push({
        field: 'value',
        message: `Value must be at least ${rules.minLength} characters long`,
        code: 'VALUE_TOO_SHORT',
        severity: 'error',
        value: value.length
      });
    }

    if (rules.maxLength && value.length > rules.maxLength) {
      errors.push({
        field: 'value',
        message: `Value must not exceed ${rules.maxLength} characters`,
        code: 'VALUE_TOO_LONG',
        severity: 'error',
        value: value.length
      });
    }

    // Check pattern
    if (rules.pattern && !rules.pattern.test(value)) {
      errors.push({
        field: 'value',
        message: 'Value does not match required pattern',
        code: 'INVALID_PATTERN',
        severity: 'error',
        value
      });
    }

    // Check custom validation
    if (rules.custom) {
      const customResult = rules.custom(value);
      if (customResult !== true) {
        errors.push({
          field: 'value',
          message: typeof customResult === 'string' ? customResult : 'Custom validation failed',
          code: 'CUSTOM_VALIDATION_FAILED',
          severity: 'error',
          value
        });
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate enum value
   */
  private validateEnum(value: any, allowedValues: any[]): boolean {
    return allowedValues.includes(value);
  }

  /**
   * Validate configuration security
   */
  private validateConfigSecurity(config: PaymentConfig): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Check for potential security issues - but be more lenient with Dodo Payments
    if (config.mode === 'live' && config.apiKey.toLowerCase().includes('test')) {
      warnings.push({
        field: 'apiKey',
        message: 'Live mode configuration may contain test-like API key. Please verify this is correct.',
        code: 'POTENTIAL_TEST_KEY_IN_LIVE',
        value: config.apiKey.substring(0, 10) + '...'
      });
    }

    if (config.mode === 'test' && config.apiKey.toLowerCase().includes('live')) {
      warnings.push({
        field: 'apiKey',
        message: 'Test mode configuration may contain live-like API key. Please verify this is correct.',
        code: 'POTENTIAL_LIVE_KEY_IN_TEST',
        value: config.apiKey.substring(0, 10) + '...'
      });
    }

    // Check for weak API keys (but don't fail validation)
    if (config.apiKey.length < 20) {
      warnings.push({
        field: 'apiKey',
        message: 'API key appears to be shorter than typical. Please verify it is correct.',
        code: 'SHORT_API_KEY_WARNING',
        value: config.apiKey.length
      });
    }

    // Check for common weak patterns
    const weakPatterns = [
      /^(test|demo|sample|example)_/i,
      /^[0-9]+$/,
      /^[a-z]+$/,
      /password|secret|key123/i
    ];

    const hasWeakPattern = weakPatterns.some(pattern => pattern.test(config.apiKey));
    if (hasWeakPattern) {
      warnings.push({
        field: 'apiKey',
        message: 'API key appears to use a common weak pattern. Please verify it is a valid production key.',
        code: 'WEAK_API_KEY_PATTERN',
        value: config.apiKey.substring(0, 10) + '...'
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Validate checkout security
   */
  private validateCheckoutSecurity(options: CheckoutOptions): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Check for potential XSS in string fields
    const stringFields = [
      { field: 'customerEmail', value: options.customerEmail },
      { field: 'redirectUrl', value: options.redirectUrl },
      { field: 'paymentLink', value: options.paymentLink }
    ];

    stringFields.forEach(({ field, value }) => {
      if (value && this.containsXSSPatterns(value)) {
        errors.push({
          field,
          message: 'Value contains potentially malicious content',
          code: 'POTENTIAL_XSS_DETECTED',
          severity: 'error',
          value
        });
      }
    });

    // Check query parameters for injection attempts
    if (options.queryParams) {
      Object.entries(options.queryParams).forEach(([key, value]) => {
        if (this.containsSQLInjectionPatterns(value)) {
          errors.push({
            field: `queryParams.${key}`,
            message: 'Query parameter contains potentially malicious SQL patterns',
            code: 'POTENTIAL_SQL_INJECTION_DETECTED',
            severity: 'error',
            value
          });
        }
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Sanitize string input
   */
  private sanitizeString(input: string): string {
    if (!this.securityOptions.enableSanitization) {
      return input;
    }

    let sanitized = input;

    // Remove null bytes
    sanitized = sanitized.replace(/\0/g, '');

    // Limit length
    if (sanitized.length > this.securityOptions.maxStringLength) {
      sanitized = sanitized.substring(0, this.securityOptions.maxStringLength);
    }

    // Only check for truly malicious patterns, not general blocked patterns for API keys
    const maliciousPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, // Script tags
      /javascript:/gi, // JavaScript protocol
      /on\w+\s*=/gi, // Event handlers
      /expression\s*\(/gi, // CSS expressions
      /vbscript:/gi, // VBScript protocol
      /data:text\/html/gi, // Data URLs with HTML
    ];

    // Only apply malicious pattern checking, not SQL injection patterns for API keys
    for (const pattern of maliciousPatterns) {
      if (pattern.test(sanitized)) {
        // If malicious pattern found, return empty string to trigger validation error
        return '';
      }
    }

    return sanitized;
  }

  /**
   * Check for XSS patterns
   */
  private containsXSSPatterns(input: string): boolean {
    if (!this.securityOptions.enableXSSProtection) {
      return false;
    }

    const xssPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /expression\s*\(/gi,
      /vbscript:/gi,
      /data:text\/html/gi
    ];

    return xssPatterns.some(pattern => pattern.test(input));
  }

  /**
   * Check for SQL injection patterns (for user input, not API keys)
   */
  private containsSQLInjectionPatterns(input: string): boolean {
    if (!this.securityOptions.enableSQLInjectionProtection) {
      return false;
    }

    const sqlPatterns = [
      /(union|select|insert|update|delete|drop|create|alter|exec|execute)\s+/gi, // SQL keywords
      /(\-\-|\#|\/\*|\*\/)/g, // SQL comment patterns
      /(\bor\b|\band\b)\s+\d+\s*=\s*\d+/gi // SQL injection patterns
    ];

    return sqlPatterns.some(pattern => pattern.test(input));
  }

  /**
   * Validate and sanitize payment product with enhanced security
   */
  public validateAndSanitizePaymentProduct(product: PaymentProduct, index?: number): ValidationResult & { sanitizedData?: PaymentProduct } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Use enhanced parameter validation
    const parameterValidation = this.parameterValidator.validatePaymentProduct(product, index);
    
    // Convert parameter validation errors to our format
    parameterValidation.errors.forEach(error => {
      errors.push({
        field: error.field,
        message: error.message,
        code: error.code,
        severity: error.severity,
        value: error.value
      });
    });

    // Convert parameter validation warnings to our format
    parameterValidation.warnings.forEach(warning => {
      warnings.push({
        field: warning.field,
        message: warning.message,
        code: warning.code,
        value: warning.value
      });
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined,
      sanitizedData: parameterValidation.sanitizedData
    };
  }

  /**
   * Validate webhook payload with enhanced security
   */
  public validateWebhookPayload(payload: any): ValidationResult & { sanitizedData?: any } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Use enhanced parameter validation
    const parameterValidation = this.parameterValidator.validateWebhookPayload(payload);
    
    // Convert parameter validation errors to our format
    parameterValidation.errors.forEach(error => {
      errors.push({
        field: error.field,
        message: error.message,
        code: error.code,
        severity: error.severity,
        value: error.value
      });
    });

    // Convert parameter validation warnings to our format
    parameterValidation.warnings.forEach(warning => {
      warnings.push({
        field: warning.field,
        message: warning.message,
        code: warning.code,
        value: warning.value
      });
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined,
      sanitizedData: parameterValidation.sanitizedData
    };
  }

  /**
   * Sanitize user input with comprehensive security measures
   */
  public sanitizeUserInput(input: string): {
    sanitized: string;
    wasModified: boolean;
    warnings: string[];
  } {
    const result = this.inputSanitizer.sanitizeString(input);
    return {
      sanitized: result.sanitized,
      wasModified: result.wasModified,
      warnings: result.warnings
    };
  }

  /**
   * Validate API key with enhanced security checks
   */
  public validateApiKeyWithSecurity(apiKey: string, mode: 'test' | 'live'): ValidationResult & {
    strength: 'weak' | 'medium' | 'strong';
    securityIssues: string[];
  } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const securityIssues: string[] = [];

    // Basic API key validation
    const basicValidation = this.validateApiKey(apiKey, mode);
    errors.push(...basicValidation.errors);

    // Enhanced security checks
    let strength: 'weak' | 'medium' | 'strong' = 'weak';

    // Check for common security issues
    if (apiKey.length < 32) {
      securityIssues.push('API key is shorter than recommended 32 characters');
    }

    // Check for repeated patterns
    if (/(.{3,})\1/.test(apiKey)) {
      securityIssues.push('API key contains repeated patterns');
      strength = 'weak';
    }

    // Check character diversity
    const uniqueChars = new Set(apiKey).size;
    const diversity = uniqueChars / apiKey.length;
    
    if (diversity > 0.7) {
      strength = 'strong';
    } else if (diversity > 0.5) {
      strength = 'medium';
    } else {
      securityIssues.push('API key lacks character diversity');
    }

    // Check for common weak patterns
    const weakPatterns = [
      /123{3,}/i,
      /abc{3,}/i,
      /password/i,
      /default/i,
      /sample/i,
      /example/i,
      /test{3,}/i
    ];

    if (weakPatterns.some(pattern => pattern.test(apiKey))) {
      securityIssues.push('API key contains common weak patterns');
      strength = 'weak';
    }

    // Add security issues as warnings
    securityIssues.forEach(issue => {
      warnings.push({
        field: 'apiKey',
        message: issue,
        code: 'SECURITY_WARNING',
        value: apiKey.substring(0, 10) + '...'
      });
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined,
      strength,
      securityIssues
    };
  }

  /**
   * Comprehensive security audit for payment configuration
   */
  public performSecurityAudit(config: PaymentConfig): {
    passed: boolean;
    score: number;
    issues: Array<{
      severity: 'low' | 'medium' | 'high' | 'critical';
      message: string;
      field: string;
    }>;
    recommendations: string[];
  } {
    const issues: Array<{
      severity: 'low' | 'medium' | 'high' | 'critical';
      message: string;
      field: string;
    }> = [];
    const recommendations: string[] = [];

    // API key security audit
    const apiKeyValidation = this.validateApiKeyWithSecurity(config.apiKey, config.mode);
    if (apiKeyValidation.strength === 'weak') {
      issues.push({
        severity: 'high',
        message: 'API key has weak security strength',
        field: 'apiKey'
      });
      recommendations.push('Use a stronger API key with higher entropy');
    }

    // Webhook secret audit
    if (config.webhookSecret.length < 32) {
      issues.push({
        severity: 'medium',
        message: 'Webhook secret is shorter than recommended',
        field: 'webhookSecret'
      });
      recommendations.push('Use a webhook secret with at least 32 characters');
    }

    // Environment consistency check
    if (config.mode === 'live' && config.apiKey.includes('test')) {
      issues.push({
        severity: 'critical',
        message: 'Production mode using test-like API key',
        field: 'apiKey'
      });
      recommendations.push('Ensure production environment uses live API keys');
    }

    // Calculate security score
    let score = 100;
    issues.forEach(issue => {
      switch (issue.severity) {
        case 'critical':
          score -= 30;
          break;
        case 'high':
          score -= 20;
          break;
        case 'medium':
          score -= 10;
          break;
        case 'low':
          score -= 5;
          break;
      }
    });

    return {
      passed: score >= 70 && !issues.some(issue => issue.severity === 'critical'),
      score: Math.max(0, score),
      issues,
      recommendations
    };
  }



  /**
   * Update security options
   */
  public updateSecurityOptions(options: Partial<SecurityValidationOptions>): void {
    this.securityOptions = { ...this.securityOptions, ...options };
  }

  /**
   * Get current security options
   */
  public getSecurityOptions(): SecurityValidationOptions {
    return { ...this.securityOptions };
  }
}
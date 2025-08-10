import type { PaymentProduct, CheckoutOptions, PaymentConfig } from '../types';
import { InputSanitizer, type SanitizationResult } from './InputSanitizer';

/**
 * Parameter validation result
 */
export interface ParameterValidationResult {
  isValid: boolean;
  errors: ParameterValidationError[];
  warnings: ParameterValidationWarning[];
  sanitizedData?: any;
}

/**
 * Parameter validation error
 */
export interface ParameterValidationError {
  field: string;
  message: string;
  code: string;
  value?: any;
  severity: 'error' | 'warning';
}

/**
 * Parameter validation warning
 */
export interface ParameterValidationWarning {
  field: string;
  message: string;
  code: string;
  value?: any;
}

/**
 * Validation constraints for different parameter types
 */
export interface ValidationConstraints {
  required?: boolean;
  type?: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'email' | 'url';
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  allowedValues?: any[];
  customValidator?: (value: any) => boolean | string;
}

/**
 * Product validation constraints
 */
const PRODUCT_CONSTRAINTS: Record<keyof PaymentProduct, ValidationConstraints> = {
  productId: {
    required: true,
    type: 'string',
    minLength: 1,
    maxLength: 100,
    pattern: /^[a-zA-Z0-9_-]+$/
  },
  quantity: {
    required: true,
    type: 'number',
    min: 1,
    max: 10000,
    customValidator: (value: any) => Number.isInteger(value) || 'Quantity must be a whole number'
  },
  name: {
    required: false,
    type: 'string',
    maxLength: 200
  },
  description: {
    required: false,
    type: 'string',
    maxLength: 1000
  },
  price: {
    required: false,
    type: 'number',
    min: 0,
    customValidator: (value: any) => Number.isFinite(value) || 'Price must be a finite number'
  }
};

/**
 * Checkout options validation constraints
 */
const CHECKOUT_CONSTRAINTS: Record<string, ValidationConstraints> = {
  products: {
    required: false,
    type: 'array',
    customValidator: (value: any[]) => {
      if (!Array.isArray(value)) return 'Products must be an array';
      if (value.length === 0) return 'At least one product is required';
      if (value.length > 100) return 'Maximum 100 products allowed';
      return true;
    }
  },
  paymentLink: {
    required: false,
    type: 'url',
    maxLength: 2000
  },
  customerEmail: {
    required: false,
    type: 'email',
    maxLength: 254
  },
  redirectUrl: {
    required: false,
    type: 'url',
    maxLength: 2000
  },
  queryParams: {
    required: false,
    type: 'object',
    customValidator: (value: any) => {
      if (typeof value !== 'object' || value === null) return 'Query params must be an object';
      const entries = Object.entries(value);
      if (entries.length > 50) return 'Maximum 50 query parameters allowed';
      return true;
    }
  }
};

/**
 * Configuration validation constraints
 */
const CONFIG_CONSTRAINTS: Record<keyof PaymentConfig, ValidationConstraints> = {
  apiKey: {
    required: true,
    type: 'string',
    minLength: 10,
    maxLength: 200,
    customValidator: (value: string) => {
      if (!/^(test_|live_)/.test(value)) return 'API key must start with "test_" or "live_"';
      return true;
    }
  },
  mode: {
    required: true,
    type: 'string',
    allowedValues: ['test', 'live']
  },
  theme: {
    required: true,
    type: 'string',
    allowedValues: ['light', 'dark']
  },
  linkType: {
    required: true,
    type: 'string',
    allowedValues: ['static', 'dynamic']
  },
  webhookSecret: {
    required: true,
    type: 'string',
    minLength: 16,
    maxLength: 200
  }
};

/**
 * Enhanced parameter validator for payment data
 */
export class ParameterValidator {
  private static instance: ParameterValidator;
  private sanitizer: InputSanitizer;

  private constructor() {
    this.sanitizer = InputSanitizer.getInstance();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): ParameterValidator {
    if (!ParameterValidator.instance) {
      ParameterValidator.instance = new ParameterValidator();
    }
    return ParameterValidator.instance;
  }

  /**
   * Validate payment product parameters
   */
  public validatePaymentProduct(product: PaymentProduct, index?: number): ParameterValidationResult {
    const errors: ParameterValidationError[] = [];
    const warnings: ParameterValidationWarning[] = [];
    
    const fieldPrefix = index !== undefined ? `products[${index}]` : 'product';

    // Sanitize the product first
    const sanitizationResult = this.sanitizer.sanitizePaymentProduct(product);
    const sanitizedProduct = sanitizationResult.sanitized;

    // Add sanitization warnings
    sanitizationResult.warnings.forEach(warning => {
      warnings.push({
        field: fieldPrefix,
        message: warning,
        code: 'SANITIZATION_WARNING'
      });
    });

    // Validate each field
    Object.entries(PRODUCT_CONSTRAINTS).forEach(([field, constraints]) => {
      const value = (sanitizedProduct as any)[field];
      const fieldName = `${fieldPrefix}.${field}`;
      
      const fieldErrors = this.validateField(fieldName, value, constraints);
      errors.push(...fieldErrors);
    });

    // Additional business logic validations
    if (sanitizedProduct.price !== undefined && sanitizedProduct.price === 0) {
      warnings.push({
        field: `${fieldPrefix}.price`,
        message: 'Product price is set to 0',
        code: 'ZERO_PRICE_WARNING',
        value: sanitizedProduct.price
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      sanitizedData: sanitizedProduct
    };
  }

  /**
   * Validate checkout options parameters
   */
  public validateCheckoutOptions(options: CheckoutOptions): ParameterValidationResult {
    const errors: ParameterValidationError[] = [];
    const warnings: ParameterValidationWarning[] = [];

    // Sanitize the options first
    const sanitizationResult = this.sanitizer.sanitizeCheckoutOptions(options);
    const sanitizedOptions = sanitizationResult.sanitized;

    // Add sanitization warnings
    sanitizationResult.warnings.forEach(warning => {
      warnings.push({
        field: 'checkoutOptions',
        message: warning,
        code: 'SANITIZATION_WARNING'
      });
    });

    // Validate that either products or paymentLink is provided
    if (!sanitizedOptions.products && !sanitizedOptions.paymentLink) {
      errors.push({
        field: 'products|paymentLink',
        message: 'Either products or paymentLink must be provided',
        code: 'MISSING_REQUIRED_FIELD',
        severity: 'error'
      });
    }

    // Validate each field
    Object.entries(CHECKOUT_CONSTRAINTS).forEach(([field, constraints]) => {
      const value = (sanitizedOptions as any)[field];
      
      if (value !== undefined) {
        const fieldErrors = this.validateField(field, value, constraints);
        errors.push(...fieldErrors);
      }
    });

    // Validate products array if present
    if (sanitizedOptions.products) {
      sanitizedOptions.products.forEach((product, index) => {
        const productValidation = this.validatePaymentProduct(product, index);
        errors.push(...productValidation.errors);
        warnings.push(...productValidation.warnings);
      });
    }

    // Validate query parameters if present
    if (sanitizedOptions.queryParams) {
      Object.entries(sanitizedOptions.queryParams).forEach(([key, value]) => {
        // Validate key format
        if (!/^[a-zA-Z0-9_-]+$/.test(key)) {
          errors.push({
            field: `queryParams.${key}`,
            message: 'Query parameter key contains invalid characters',
            code: 'INVALID_QUERY_PARAM_KEY',
            severity: 'error',
            value: key
          });
        }

        // Validate value length
        if (typeof value === 'string' && value.length > 500) {
          errors.push({
            field: `queryParams.${key}`,
            message: 'Query parameter value is too long (max 500 characters)',
            code: 'QUERY_PARAM_VALUE_TOO_LONG',
            severity: 'error',
            value: value.length
          });
        }
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      sanitizedData: sanitizedOptions
    };
  }

  /**
   * Validate payment configuration parameters
   */
  public validatePaymentConfig(config: PaymentConfig): ParameterValidationResult {
    const errors: ParameterValidationError[] = [];
    const warnings: ParameterValidationWarning[] = [];

    // Validate each field
    Object.entries(CONFIG_CONSTRAINTS).forEach(([field, constraints]) => {
      const value = (config as any)[field];
      const fieldErrors = this.validateField(field, value, constraints);
      errors.push(...fieldErrors);
    });

    // Additional configuration validations
    if (config.mode === 'test' && config.apiKey.startsWith('live_')) {
      warnings.push({
        field: 'apiKey',
        message: 'Using live API key in test mode',
        code: 'LIVE_KEY_IN_TEST_MODE',
        value: config.apiKey.substring(0, 10) + '...'
      });
    }

    if (config.mode === 'live' && config.apiKey.startsWith('test_')) {
      errors.push({
        field: 'apiKey',
        message: 'Cannot use test API key in live mode',
        code: 'TEST_KEY_IN_LIVE_MODE',
        severity: 'error',
        value: config.apiKey.substring(0, 10) + '...'
      });
    }

    // Validate webhook secret strength
    if (config.webhookSecret.length < 32) {
      warnings.push({
        field: 'webhookSecret',
        message: 'Webhook secret should be at least 32 characters for better security',
        code: 'WEAK_WEBHOOK_SECRET',
        value: config.webhookSecret.length
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      sanitizedData: config
    };
  }

  /**
   * Validate webhook payload parameters
   */
  public validateWebhookPayload(payload: any): ParameterValidationResult {
    const errors: ParameterValidationError[] = [];
    const warnings: ParameterValidationWarning[] = [];

    // Basic structure validation
    if (typeof payload !== 'object' || payload === null) {
      errors.push({
        field: 'payload',
        message: 'Webhook payload must be an object',
        code: 'INVALID_PAYLOAD_TYPE',
        severity: 'error',
        value: typeof payload
      });
      return { isValid: false, errors, warnings };
    }

    // Required fields validation
    const requiredFields = ['type', 'data'];
    requiredFields.forEach(field => {
      if (!(field in payload)) {
        errors.push({
          field: field,
          message: `Required field '${field}' is missing from webhook payload`,
          code: 'MISSING_REQUIRED_FIELD',
          severity: 'error'
        });
      }
    });

    // Validate event type
    if (payload.type) {
      const allowedTypes = [
        'payment.succeeded',
        'payment.failed',
        'subscription.created',
        'subscription.updated',
        'subscription.canceled'
      ];
      
      if (!allowedTypes.includes(payload.type)) {
        errors.push({
          field: 'type',
          message: 'Invalid webhook event type',
          code: 'INVALID_EVENT_TYPE',
          severity: 'error',
          value: payload.type
        });
      }
    }

    // Validate data object
    if (payload.data) {
      if (typeof payload.data !== 'object') {
        errors.push({
          field: 'data',
          message: 'Webhook data must be an object',
          code: 'INVALID_DATA_TYPE',
          severity: 'error',
          value: typeof payload.data
        });
      } else {
        // Validate required data fields
        if (!payload.data.id) {
          errors.push({
            field: 'data.id',
            message: 'Webhook data must include an ID',
            code: 'MISSING_DATA_ID',
            severity: 'error'
          });
        }

        // Sanitize string fields in data
        Object.entries(payload.data).forEach(([key, value]) => {
          if (typeof value === 'string') {
            const sanitizationResult = this.sanitizer.sanitizeString(value);
            if (sanitizationResult.wasModified) {
              warnings.push({
                field: `data.${key}`,
                message: `Data field was sanitized: ${sanitizationResult.warnings.join(', ')}`,
                code: 'DATA_SANITIZATION_WARNING',
                value: value
              });
            }
          }
        });
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      sanitizedData: payload
    };
  }

  /**
   * Validate a single field against constraints
   */
  private validateField(fieldName: string, value: any, constraints: ValidationConstraints): ParameterValidationError[] {
    const errors: ParameterValidationError[] = [];

    // Check if required
    if (constraints.required && (value === undefined || value === null || value === '')) {
      errors.push({
        field: fieldName,
        message: `${fieldName} is required`,
        code: 'MISSING_REQUIRED_FIELD',
        severity: 'error'
      });
      return errors;
    }

    // Skip other validations if value is not provided and not required
    if (value === undefined || value === null) {
      return errors;
    }

    // Type validation
    if (constraints.type) {
      const typeError = this.validateType(fieldName, value, constraints.type);
      if (typeError) {
        errors.push(typeError);
        return errors; // Don't continue if type is wrong
      }
    }

    // String-specific validations
    if (typeof value === 'string') {
      if (constraints.minLength && value.length < constraints.minLength) {
        errors.push({
          field: fieldName,
          message: `${fieldName} must be at least ${constraints.minLength} characters long`,
          code: 'VALUE_TOO_SHORT',
          severity: 'error',
          value: value.length
        });
      }

      if (constraints.maxLength && value.length > constraints.maxLength) {
        errors.push({
          field: fieldName,
          message: `${fieldName} must not exceed ${constraints.maxLength} characters`,
          code: 'VALUE_TOO_LONG',
          severity: 'error',
          value: value.length
        });
      }

      if (constraints.pattern && !constraints.pattern.test(value)) {
        errors.push({
          field: fieldName,
          message: `${fieldName} does not match required pattern`,
          code: 'INVALID_PATTERN',
          severity: 'error',
          value: value
        });
      }
    }

    // Number-specific validations
    if (typeof value === 'number') {
      if (constraints.min !== undefined && value < constraints.min) {
        errors.push({
          field: fieldName,
          message: `${fieldName} must be at least ${constraints.min}`,
          code: 'VALUE_TOO_SMALL',
          severity: 'error',
          value: value
        });
      }

      if (constraints.max !== undefined && value > constraints.max) {
        errors.push({
          field: fieldName,
          message: `${fieldName} must not exceed ${constraints.max}`,
          code: 'VALUE_TOO_LARGE',
          severity: 'error',
          value: value
        });
      }
    }

    // Allowed values validation
    if (constraints.allowedValues && !constraints.allowedValues.includes(value)) {
      errors.push({
        field: fieldName,
        message: `${fieldName} must be one of: ${constraints.allowedValues.join(', ')}`,
        code: 'INVALID_VALUE',
        severity: 'error',
        value: value
      });
    }

    // Custom validation
    if (constraints.customValidator) {
      const customResult = constraints.customValidator(value);
      if (customResult !== true) {
        errors.push({
          field: fieldName,
          message: typeof customResult === 'string' ? customResult : `${fieldName} failed custom validation`,
          code: 'CUSTOM_VALIDATION_FAILED',
          severity: 'error',
          value: value
        });
      }
    }

    return errors;
  }

  /**
   * Validate field type
   */
  private validateType(fieldName: string, value: any, expectedType: string): ParameterValidationError | null {
    switch (expectedType) {
      case 'string':
        if (typeof value !== 'string') {
          return {
            field: fieldName,
            message: `${fieldName} must be a string`,
            code: 'INVALID_TYPE',
            severity: 'error',
            value: typeof value
          };
        }
        break;

      case 'number':
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          return {
            field: fieldName,
            message: `${fieldName} must be a valid number`,
            code: 'INVALID_TYPE',
            severity: 'error',
            value: typeof value
          };
        }
        break;

      case 'boolean':
        if (typeof value !== 'boolean') {
          return {
            field: fieldName,
            message: `${fieldName} must be a boolean`,
            code: 'INVALID_TYPE',
            severity: 'error',
            value: typeof value
          };
        }
        break;

      case 'array':
        if (!Array.isArray(value)) {
          return {
            field: fieldName,
            message: `${fieldName} must be an array`,
            code: 'INVALID_TYPE',
            severity: 'error',
            value: typeof value
          };
        }
        break;

      case 'object':
        if (typeof value !== 'object' || value === null || Array.isArray(value)) {
          return {
            field: fieldName,
            message: `${fieldName} must be an object`,
            code: 'INVALID_TYPE',
            severity: 'error',
            value: typeof value
          };
        }
        break;

      case 'email':
        if (typeof value !== 'string') {
          return {
            field: fieldName,
            message: `${fieldName} must be a string`,
            code: 'INVALID_TYPE',
            severity: 'error',
            value: typeof value
          };
        }
        const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
        if (!emailRegex.test(value)) {
          return {
            field: fieldName,
            message: `${fieldName} must be a valid email address`,
            code: 'INVALID_EMAIL_FORMAT',
            severity: 'error',
            value: value
          };
        }
        break;

      case 'url':
        if (typeof value !== 'string') {
          return {
            field: fieldName,
            message: `${fieldName} must be a string`,
            code: 'INVALID_TYPE',
            severity: 'error',
            value: typeof value
          };
        }
        try {
          new URL(value);
        } catch {
          return {
            field: fieldName,
            message: `${fieldName} must be a valid URL`,
            code: 'INVALID_URL_FORMAT',
            severity: 'error',
            value: value
          };
        }
        break;
    }

    return null;
  }
}
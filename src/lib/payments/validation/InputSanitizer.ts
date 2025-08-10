import type { PaymentProduct, CheckoutOptions } from '../types';

/**
 * Input sanitization options
 */
export interface SanitizationOptions {
  enableHtmlEscaping: boolean;
  enableSqlInjectionProtection: boolean;
  enableXssProtection: boolean;
  enableScriptTagRemoval: boolean;
  maxStringLength: number;
  allowedCharacters?: RegExp;
  blockedPatterns?: RegExp[];
}

/**
 * Default sanitization options
 */
const DEFAULT_SANITIZATION_OPTIONS: SanitizationOptions = {
  enableHtmlEscaping: true,
  enableSqlInjectionProtection: true,
  enableXssProtection: true,
  enableScriptTagRemoval: true,
  maxStringLength: 1000,
  allowedCharacters: /[a-zA-Z0-9\s\-_@.+()[\]{}:;,!?'"\/\\]/g,
  blockedPatterns: [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, // Script tags
    /javascript:/gi, // JavaScript protocol
    /on\w+\s*=/gi, // Event handlers
    /expression\s*\(/gi, // CSS expressions
    /vbscript:/gi, // VBScript protocol
    /data:text\/html/gi, // Data URLs with HTML
    /(union|select|insert|update|delete|drop|create|alter|exec|execute)\s+/gi, // SQL keywords
    /(\-\-|\#|\/\*|\*\/)/g, // SQL comment patterns
    /(\bor\b|\band\b)\s+\d+\s*=\s*\d+/gi, // SQL injection patterns
    /\0/g, // Null bytes
    /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g // Control characters
  ]
};

/**
 * Sanitization result interface
 */
export interface SanitizationResult {
  sanitized: string;
  wasModified: boolean;
  removedPatterns: string[];
  warnings: string[];
}

/**
 * Input sanitizer for payment-related data
 */
export class InputSanitizer {
  private static instance: InputSanitizer;
  private options: SanitizationOptions;

  private constructor(options?: Partial<SanitizationOptions>) {
    this.options = { ...DEFAULT_SANITIZATION_OPTIONS, ...options };
  }

  /**
   * Get singleton instance
   */
  public static getInstance(options?: Partial<SanitizationOptions>): InputSanitizer {
    if (!InputSanitizer.instance) {
      InputSanitizer.instance = new InputSanitizer(options);
    }
    return InputSanitizer.instance;
  }

  /**
   * Sanitize a string input
   */
  public sanitizeString(input: string): SanitizationResult {
    if (typeof input !== 'string') {
      return {
        sanitized: '',
        wasModified: true,
        removedPatterns: ['non-string-input'],
        warnings: ['Input was not a string and was converted to empty string']
      };
    }

    let sanitized = input;
    const removedPatterns: string[] = [];
    const warnings: string[] = [];
    const originalLength = input.length;

    // Remove null bytes and control characters
    if (this.options.blockedPatterns) {
      for (const pattern of this.options.blockedPatterns) {
        if (pattern.test(sanitized)) {
          const matches = sanitized.match(pattern);
          if (matches) {
            removedPatterns.push(...matches);
          }
          sanitized = sanitized.replace(pattern, '');
        }
      }
    }

    // HTML escape if enabled
    if (this.options.enableHtmlEscaping) {
      const htmlEscaped = this.escapeHtml(sanitized);
      if (htmlEscaped !== sanitized) {
        warnings.push('HTML characters were escaped');
        sanitized = htmlEscaped;
      }
    }

    // Limit length
    if (sanitized.length > this.options.maxStringLength) {
      sanitized = sanitized.substring(0, this.options.maxStringLength);
      warnings.push(`Input was truncated to ${this.options.maxStringLength} characters`);
    }

    // Check for suspicious patterns
    if (this.options.enableXssProtection && this.containsXssPatterns(sanitized)) {
      warnings.push('Potential XSS patterns detected and removed');
      sanitized = this.removeXssPatterns(sanitized);
    }

    if (this.options.enableSqlInjectionProtection && this.containsSqlInjectionPatterns(sanitized)) {
      warnings.push('Potential SQL injection patterns detected and removed');
      sanitized = this.removeSqlInjectionPatterns(sanitized);
    }

    return {
      sanitized,
      wasModified: sanitized !== input || originalLength !== sanitized.length,
      removedPatterns,
      warnings
    };
  }

  /**
   * Sanitize payment product data
   */
  public sanitizePaymentProduct(product: PaymentProduct): {
    sanitized: PaymentProduct;
    warnings: string[];
  } {
    const warnings: string[] = [];
    const sanitized: PaymentProduct = { ...product };

    // Sanitize product ID
    const productIdResult = this.sanitizeString(product.productId);
    sanitized.productId = productIdResult.sanitized;
    if (productIdResult.wasModified) {
      warnings.push(`Product ID was sanitized: ${productIdResult.warnings.join(', ')}`);
    }

    // Sanitize optional string fields
    if (product.name) {
      const nameResult = this.sanitizeString(product.name);
      sanitized.name = nameResult.sanitized;
      if (nameResult.wasModified) {
        warnings.push(`Product name was sanitized: ${nameResult.warnings.join(', ')}`);
      }
    }

    if (product.description) {
      const descResult = this.sanitizeString(product.description);
      sanitized.description = descResult.sanitized;
      if (descResult.wasModified) {
        warnings.push(`Product description was sanitized: ${descResult.warnings.join(', ')}`);
      }
    }

    // Validate and sanitize quantity
    if (typeof product.quantity !== 'number' || !Number.isInteger(product.quantity) || product.quantity <= 0) {
      sanitized.quantity = 1;
      warnings.push('Product quantity was invalid and set to 1');
    }

    // Validate and sanitize price
    if (product.price !== undefined) {
      if (typeof product.price !== 'number' || product.price < 0 || !Number.isFinite(product.price)) {
        delete sanitized.price;
        warnings.push('Product price was invalid and removed');
      }
    }

    return { sanitized, warnings };
  }

  /**
   * Sanitize checkout options
   */
  public sanitizeCheckoutOptions(options: CheckoutOptions): {
    sanitized: CheckoutOptions;
    warnings: string[];
  } {
    const warnings: string[] = [];
    const sanitized: CheckoutOptions = { ...options };

    // Sanitize products array
    if (options.products) {
      if (Array.isArray(options.products)) {
        const sanitizedProducts: PaymentProduct[] = [];
        options.products.forEach((product, index) => {
          const productResult = this.sanitizePaymentProduct(product);
          sanitizedProducts.push(productResult.sanitized);
          if (productResult.warnings.length > 0) {
            warnings.push(`Product ${index}: ${productResult.warnings.join(', ')}`);
          }
        });
        sanitized.products = sanitizedProducts;
      } else {
        warnings.push('Products field is not an array and was removed');
        delete sanitized.products;
      }
    }

    // Sanitize payment link
    if (options.paymentLink) {
      const linkResult = this.sanitizeString(options.paymentLink);
      sanitized.paymentLink = linkResult.sanitized;
      if (linkResult.wasModified) {
        warnings.push(`Payment link was sanitized: ${linkResult.warnings.join(', ')}`);
      }
    }

    // Sanitize customer email
    if (options.customerEmail) {
      const emailResult = this.sanitizeString(options.customerEmail);
      sanitized.customerEmail = emailResult.sanitized;
      if (emailResult.wasModified) {
        warnings.push(`Customer email was sanitized: ${emailResult.warnings.join(', ')}`);
      }
    }

    // Sanitize redirect URL
    if (options.redirectUrl) {
      const urlResult = this.sanitizeString(options.redirectUrl);
      sanitized.redirectUrl = urlResult.sanitized;
      if (urlResult.wasModified) {
        warnings.push(`Redirect URL was sanitized: ${urlResult.warnings.join(', ')}`);
      }
    }

    // Sanitize query parameters
    if (options.queryParams) {
      const sanitizedParams: Record<string, string> = {};
      Object.entries(options.queryParams).forEach(([key, value]) => {
        const keyResult = this.sanitizeString(key);
        const valueResult = this.sanitizeString(value);
        
        sanitizedParams[keyResult.sanitized] = valueResult.sanitized;
        
        if (keyResult.wasModified) {
          warnings.push(`Query param key "${key}" was sanitized: ${keyResult.warnings.join(', ')}`);
        }
        if (valueResult.wasModified) {
          warnings.push(`Query param value for "${key}" was sanitized: ${valueResult.warnings.join(', ')}`);
        }
      });
      sanitized.queryParams = sanitizedParams;
    }

    return { sanitized, warnings };
  }

  /**
   * Escape HTML characters
   */
  private escapeHtml(input: string): string {
    const htmlEscapes: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '/': '&#x2F;'
    };

    return input.replace(/[&<>"'\/]/g, (match) => htmlEscapes[match]);
  }

  /**
   * Check for XSS patterns
   */
  private containsXssPatterns(input: string): boolean {
    const xssPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /expression\s*\(/gi,
      /vbscript:/gi,
      /data:text\/html/gi,
      /<iframe\b[^>]*>/gi,
      /<object\b[^>]*>/gi,
      /<embed\b[^>]*>/gi,
      /<link\b[^>]*>/gi,
      /<meta\b[^>]*>/gi
    ];

    return xssPatterns.some(pattern => pattern.test(input));
  }

  /**
   * Remove XSS patterns
   */
  private removeXssPatterns(input: string): string {
    const xssPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /expression\s*\(/gi,
      /vbscript:/gi,
      /data:text\/html/gi,
      /<iframe\b[^>]*>/gi,
      /<object\b[^>]*>/gi,
      /<embed\b[^>]*>/gi,
      /<link\b[^>]*>/gi,
      /<meta\b[^>]*>/gi
    ];

    let sanitized = input;
    xssPatterns.forEach(pattern => {
      sanitized = sanitized.replace(pattern, '');
    });

    return sanitized;
  }

  /**
   * Check for SQL injection patterns
   */
  private containsSqlInjectionPatterns(input: string): boolean {
    const sqlPatterns = [
      /(union|select|insert|update|delete|drop|create|alter|exec|execute)\s+/gi,
      /(\-\-|\#|\/\*|\*\/)/g,
      /(\bor\b|\band\b)\s+\d+\s*=\s*\d+/gi,
      /'\s*(or|and)\s*'.*?'/gi,
      /;\s*(drop|delete|update|insert)/gi,
      /\bxp_\w+/gi, // SQL Server extended procedures
      /\bsp_\w+/gi, // SQL Server stored procedures
      /\bwaitfor\s+delay/gi // SQL Server time delays
    ];

    return sqlPatterns.some(pattern => pattern.test(input));
  }

  /**
   * Remove SQL injection patterns
   */
  private removeSqlInjectionPatterns(input: string): string {
    const sqlPatterns = [
      /(union|select|insert|update|delete|drop|create|alter|exec|execute)\s+/gi,
      /(\-\-|\#|\/\*|\*\/)/g,
      /(\bor\b|\band\b)\s+\d+\s*=\s*\d+/gi,
      /'\s*(or|and)\s*'.*?'/gi,
      /;\s*(drop|delete|update|insert)/gi,
      /\bxp_\w+/gi,
      /\bsp_\w+/gi,
      /\bwaitfor\s+delay/gi
    ];

    let sanitized = input;
    sqlPatterns.forEach(pattern => {
      sanitized = sanitized.replace(pattern, '');
    });

    return sanitized;
  }

  /**
   * Update sanitization options
   */
  public updateOptions(options: Partial<SanitizationOptions>): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Get current sanitization options
   */
  public getOptions(): SanitizationOptions {
    return { ...this.options };
  }

  /**
   * Reset to default options
   */
  public resetToDefaults(): void {
    this.options = { ...DEFAULT_SANITIZATION_OPTIONS };
  }
}
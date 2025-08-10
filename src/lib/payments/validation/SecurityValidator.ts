import type { PaymentConfig, CheckoutOptions, PaymentProduct } from '../types';
import { InputSanitizer, type SanitizationResult } from './InputSanitizer';
import { SecurityManager } from '../security/SecurityManager';

/**
 * Security validation result interface
 */
export interface SecurityValidationResult {
  isSecure: boolean;
  securityScore: number; // 0-100
  vulnerabilities: SecurityVulnerability[];
  sanitizedData?: any;
  recommendations: SecurityRecommendation[];
}

/**
 * Security vulnerability interface
 */
export interface SecurityVulnerability {
  type: 'xss' | 'sql_injection' | 'path_traversal' | 'code_injection' | 'header_injection' | 'ldap_injection';
  severity: 'low' | 'medium' | 'high' | 'critical';
  field: string;
  description: string;
  payload: string;
  mitigation: string;
}

/**
 * Security recommendation interface
 */
export interface SecurityRecommendation {
  category: 'input_validation' | 'sanitization' | 'configuration' | 'access_control';
  priority: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  action: string;
}

/**
 * Advanced security patterns for detection
 */
const SECURITY_PATTERNS = {
  xss: [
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
    /<meta\b[^>]*>/gi,
    /<svg\b[^>]*>/gi,
    /&lt;script/gi,
    /&lt;iframe/gi,
    /&#x3C;script/gi,
    /\u003cscript/gi
  ],
  sqlInjection: [
    /(union|select|insert|update|delete|drop|create|alter|exec|execute)\s+/gi,
    /(\-\-|\#|\/\*|\*\/)/g,
    /(\bor\b|\band\b)\s+\d+\s*=\s*\d+/gi,
    /'\s*(or|and)\s*'.*?'/gi,
    /;\s*(drop|delete|update|insert)/gi,
    /\bxp_\w+/gi,
    /\bsp_\w+/gi,
    /\bwaitfor\s+delay/gi,
    /\bunion\s+all\s+select/gi,
    /\bhaving\s+\d+\s*=\s*\d+/gi,
    /\bgroup\s+by\s+\d+/gi,
    /\border\s+by\s+\d+/gi
  ],
  pathTraversal: [
    /\.\.[\/\\]/g,
    /\.\.[\/\\]\.\.[\/\\]/g,
    /[\/\\]\.\.[\/\\]/g,
    /\.\.%2f/gi,
    /\.\.%5c/gi,
    /%2e%2e%2f/gi,
    /%2e%2e%5c/gi,
    /\.\.\/\.\.\/\.\.\//g,
    /\.\.\\\.\.\\\..\\/g,
    /\.\.\//g,
    /\.\.\\/g
  ],
  codeInjection: [
    /eval\s*\(/gi,
    /function\s*\(/gi,
    /new\s+function/gi,
    /settimeout\s*\(/gi,
    /setinterval\s*\(/gi,
    /\$\{.*?\}/g,
    /`.*?\$\{.*?\}.*?`/g,
    /require\s*\(/gi,
    /import\s*\(/gi,
    /process\./gi,
    /global\./gi,
    /__proto__/gi,
    /constructor/gi
  ],
  headerInjection: [
    /\r\n/g,
    /\n/g,
    /\r/g,
    /%0d%0a/gi,
    /%0a/gi,
    /%0d/gi,
    /\u000d\u000a/g,
    /\u000a/g,
    /\u000d/g,
    /[\r\n]/g
  ],
  ldapInjection: [
    /\*\)/g,
    /\|\(/g,
    /&\(/g,
    /!\(/g,
    /\(\|/g,
    /\(&/g,
    /\(!/g,
    /\(\*/g,
    /\)\(/g,
    /\*\)\(/g,
    /\)\(\|/g,
    /\)\(&/g
  ]
};

/**
 * Enhanced security validator for comprehensive security checks
 */
export class SecurityValidator {
  private static instance: SecurityValidator;
  private sanitizer: InputSanitizer;
  private securityManager: SecurityManager;

  private constructor() {
    this.sanitizer = InputSanitizer.getInstance();
    this.securityManager = SecurityManager.getInstance();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): SecurityValidator {
    if (!SecurityValidator.instance) {
      SecurityValidator.instance = new SecurityValidator();
    }
    return SecurityValidator.instance;
  }

  /**
   * Perform comprehensive security validation on payment configuration
   */
  public validatePaymentConfigSecurity(config: PaymentConfig): SecurityValidationResult {
    const vulnerabilities: SecurityVulnerability[] = [];
    const recommendations: SecurityRecommendation[] = [];

    // Validate API key security
    const apiKeyVulns = this.validateApiKeySecurity(config.apiKey, config.mode);
    vulnerabilities.push(...apiKeyVulns);

    // Validate webhook secret security
    const webhookVulns = this.validateWebhookSecretSecurity(config.webhookSecret);
    vulnerabilities.push(...webhookVulns);

    // Check for configuration mismatches
    if (config.mode === 'live' && config.apiKey.startsWith('test_')) {
      vulnerabilities.push({
        type: 'code_injection',
        severity: 'critical',
        field: 'apiKey',
        description: 'Test API key used in live mode - critical security risk',
        payload: config.apiKey.substring(0, 10) + '...',
        mitigation: 'Use a proper live API key for production environment'
      });
    }

    // Generate recommendations
    if (config.webhookSecret.length < 32) {
      recommendations.push({
        category: 'configuration',
        priority: 'high',
        message: 'Webhook secret should be at least 32 characters for optimal security',
        action: 'Generate a longer, more random webhook secret'
      });
    }

    const securityScore = this.calculateSecurityScore(vulnerabilities);

    return {
      isSecure: vulnerabilities.filter(v => v.severity === 'critical' || v.severity === 'high').length === 0,
      securityScore,
      vulnerabilities,
      recommendations
    };
  }

  /**
   * Perform comprehensive security validation on checkout options
   */
  public validateCheckoutOptionsSecurity(options: CheckoutOptions): SecurityValidationResult {
    const vulnerabilities: SecurityVulnerability[] = [];
    const recommendations: SecurityRecommendation[] = [];
    let sanitizedData: CheckoutOptions = { ...options };

    // Validate products array
    if (options.products) {
      const productResults = options.products.map((product, index) => 
        this.validateProductSecurity(product, index)
      );
      
      productResults.forEach(result => {
        vulnerabilities.push(...result.vulnerabilities);
        recommendations.push(...result.recommendations);
      });

      sanitizedData.products = productResults.map(result => result.sanitizedData);
    }

    // Validate string fields
    const stringFields = [
      { field: 'customerEmail', value: options.customerEmail },
      { field: 'redirectUrl', value: options.redirectUrl },
      { field: 'paymentLink', value: options.paymentLink }
    ];

    stringFields.forEach(({ field, value }) => {
      if (value) {
        const fieldVulns = this.validateStringFieldSecurity(field, value);
        vulnerabilities.push(...fieldVulns.vulnerabilities);
        recommendations.push(...fieldVulns.recommendations);
        
        if (fieldVulns.sanitizedData) {
          (sanitizedData as any)[field] = fieldVulns.sanitizedData;
        }
      }
    });

    // Validate query parameters
    if (options.queryParams) {
      const queryParamResults = this.validateQueryParametersSecurity(options.queryParams);
      vulnerabilities.push(...queryParamResults.vulnerabilities);
      recommendations.push(...queryParamResults.recommendations);
      sanitizedData.queryParams = queryParamResults.sanitizedData;
    }

    const securityScore = this.calculateSecurityScore(vulnerabilities);

    return {
      isSecure: vulnerabilities.filter(v => v.severity === 'critical' || v.severity === 'high').length === 0,
      securityScore,
      vulnerabilities,
      sanitizedData,
      recommendations
    };
  }

  /**
   * Validate API key security
   */
  private validateApiKeySecurity(apiKey: string, mode: 'test' | 'live'): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    // Check for basic security issues
    if (!apiKey || apiKey.length < 20) {
      vulnerabilities.push({
        type: 'code_injection',
        severity: 'critical',
        field: 'apiKey',
        description: 'API key is too short or missing',
        payload: apiKey || 'null',
        mitigation: 'Use a proper API key with sufficient length'
      });
    }

    // Check for weak patterns
    const weakPatterns = [
      /^(test_|live_)?123+/i,
      /^(test_|live_)?abc+/i,
      /^(test_|live_)?password/i,
      /^(test_|live_)?default/i,
      /^(test_|live_)?sample/i,
      /^(test_|live_)?example/i
    ];

    if (weakPatterns.some(pattern => pattern.test(apiKey))) {
      vulnerabilities.push({
        type: 'code_injection',
        severity: 'high',
        field: 'apiKey',
        description: 'API key appears to be a default or weak example key',
        payload: apiKey.substring(0, 10) + '...',
        mitigation: 'Use a proper API key from your payment provider'
      });
    }

    // Check entropy
    const entropy = this.calculateEntropy(apiKey);
    if (entropy < 3.0) {
      vulnerabilities.push({
        type: 'code_injection',
        severity: 'medium',
        field: 'apiKey',
        description: 'API key has low entropy (not random enough)',
        payload: 'entropy: ' + entropy.toFixed(2),
        mitigation: 'Use a more random API key with higher entropy'
      });
    }

    return vulnerabilities;
  }

  /**
   * Validate webhook secret security
   */
  private validateWebhookSecretSecurity(webhookSecret: string): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    if (!webhookSecret || webhookSecret.length < 16) {
      vulnerabilities.push({
        type: 'code_injection',
        severity: 'high',
        field: 'webhookSecret',
        description: 'Webhook secret is too short or missing',
        payload: webhookSecret || 'null',
        mitigation: 'Use a webhook secret with at least 16 characters'
      });
    }

    const entropy = this.calculateEntropy(webhookSecret);
    if (entropy < 3.5) {
      vulnerabilities.push({
        type: 'code_injection',
        severity: 'medium',
        field: 'webhookSecret',
        description: 'Webhook secret has low entropy',
        payload: 'entropy: ' + entropy.toFixed(2),
        mitigation: 'Use a more random webhook secret'
      });
    }

    return vulnerabilities;
  }

  /**
   * Validate product security
   */
  private validateProductSecurity(product: PaymentProduct, index: number): {
    vulnerabilities: SecurityVulnerability[];
    recommendations: SecurityRecommendation[];
    sanitizedData: PaymentProduct;
  } {
    const vulnerabilities: SecurityVulnerability[] = [];
    const recommendations: SecurityRecommendation[] = [];
    const sanitizedData: PaymentProduct = { ...product };

    const fieldPrefix = `products[${index}]`;

    // Validate product ID
    const productIdVulns = this.detectSecurityVulnerabilities(product.productId, `${fieldPrefix}.productId`);
    vulnerabilities.push(...productIdVulns);

    // Sanitize product ID
    const productIdSanitized = this.sanitizer.sanitizeString(product.productId);
    sanitizedData.productId = productIdSanitized.sanitized;

    // Validate optional string fields
    if (product.name) {
      const nameVulns = this.detectSecurityVulnerabilities(product.name, `${fieldPrefix}.name`);
      vulnerabilities.push(...nameVulns);
      
      const nameSanitized = this.sanitizer.sanitizeString(product.name);
      sanitizedData.name = nameSanitized.sanitized;
      
      if (nameVulns.length > 0 || nameSanitized.wasModified) {
        recommendations.push({
          category: 'sanitization',
          priority: 'medium',
          message: `Product name contains security issues and was sanitized`,
          action: 'Review input validation and sanitization procedures'
        });
      }
    }

    if (product.description) {
      const descVulns = this.detectSecurityVulnerabilities(product.description, `${fieldPrefix}.description`);
      vulnerabilities.push(...descVulns);
      
      const descSanitized = this.sanitizer.sanitizeString(product.description);
      sanitizedData.description = descSanitized.sanitized;
      
      if (descVulns.length > 0 || descSanitized.wasModified) {
        recommendations.push({
          category: 'sanitization',
          priority: 'medium',
          message: `Product description contains security issues and was sanitized`,
          action: 'Review input validation and sanitization procedures'
        });
      }
    }

    // Validate quantity for potential overflow
    if (typeof product.quantity === 'number') {
      if (product.quantity > Number.MAX_SAFE_INTEGER || product.quantity < 0 || !Number.isInteger(product.quantity)) {
        vulnerabilities.push({
          type: 'code_injection',
          severity: 'medium',
          field: `${fieldPrefix}.quantity`,
          description: 'Product quantity is outside safe integer range or invalid',
          payload: product.quantity.toString(),
          mitigation: 'Use a reasonable quantity value within safe integer range'
        });
      }
    }

    return { vulnerabilities, recommendations, sanitizedData };
  }

  /**
   * Validate string field security
   */
  private validateStringFieldSecurity(fieldName: string, value: string): {
    vulnerabilities: SecurityVulnerability[];
    recommendations: SecurityRecommendation[];
    sanitizedData?: string;
  } {
    const vulnerabilities = this.detectSecurityVulnerabilities(value, fieldName);
    const recommendations: SecurityRecommendation[] = [];
    
    const sanitized = this.sanitizer.sanitizeString(value);
    
    if (sanitized.wasModified || vulnerabilities.length > 0) {
      recommendations.push({
        category: 'sanitization',
        priority: 'medium',
        message: `Field ${fieldName} was sanitized due to security concerns`,
        action: 'Review input validation and sanitization procedures'
      });
    }

    return {
      vulnerabilities,
      recommendations,
      sanitizedData: sanitized.sanitized
    };
  }

  /**
   * Validate query parameters security
   */
  private validateQueryParametersSecurity(queryParams: Record<string, string>): {
    vulnerabilities: SecurityVulnerability[];
    recommendations: SecurityRecommendation[];
    sanitizedData: Record<string, string>;
  } {
    const vulnerabilities: SecurityVulnerability[] = [];
    const recommendations: SecurityRecommendation[] = [];
    const sanitizedData: Record<string, string> = {};

    Object.entries(queryParams).forEach(([key, value]) => {
      // Validate key
      const keyVulns = this.detectSecurityVulnerabilities(key, `queryParams.${key}[key]`);
      vulnerabilities.push(...keyVulns);

      // Validate value
      const valueVulns = this.detectSecurityVulnerabilities(value, `queryParams.${key}[value]`);
      vulnerabilities.push(...valueVulns);

      // Sanitize both key and value
      const keySanitized = this.sanitizer.sanitizeString(key);
      const valueSanitized = this.sanitizer.sanitizeString(value);

      sanitizedData[keySanitized.sanitized] = valueSanitized.sanitized;

      if (keySanitized.wasModified || valueSanitized.wasModified) {
        recommendations.push({
          category: 'sanitization',
          priority: 'medium',
          message: `Query parameter ${key} was sanitized`,
          action: 'Review query parameter validation'
        });
      }
    });

    return { vulnerabilities, recommendations, sanitizedData };
  }

  /**
   * Detect security vulnerabilities in a string
   */
  private detectSecurityVulnerabilities(input: string, fieldName: string): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    // Check for XSS
    if (this.containsPatterns(input, SECURITY_PATTERNS.xss)) {
      vulnerabilities.push({
        type: 'xss',
        severity: 'high',
        field: fieldName,
        description: 'Potential Cross-Site Scripting (XSS) attack detected',
        payload: this.truncatePayload(input),
        mitigation: 'Sanitize input and escape HTML characters'
      });
    }

    // Check for SQL Injection
    if (this.containsPatterns(input, SECURITY_PATTERNS.sqlInjection)) {
      vulnerabilities.push({
        type: 'sql_injection',
        severity: 'high',
        field: fieldName,
        description: 'Potential SQL Injection attack detected',
        payload: this.truncatePayload(input),
        mitigation: 'Use parameterized queries and input validation'
      });
    }

    // Check for Path Traversal
    if (this.containsPatterns(input, SECURITY_PATTERNS.pathTraversal)) {
      vulnerabilities.push({
        type: 'path_traversal',
        severity: 'medium',
        field: fieldName,
        description: 'Potential Path Traversal attack detected',
        payload: this.truncatePayload(input),
        mitigation: 'Validate and sanitize file paths'
      });
    }

    // Check for Code Injection
    if (this.containsPatterns(input, SECURITY_PATTERNS.codeInjection)) {
      vulnerabilities.push({
        type: 'code_injection',
        severity: 'critical',
        field: fieldName,
        description: 'Potential Code Injection attack detected',
        payload: this.truncatePayload(input),
        mitigation: 'Never execute user input as code'
      });
    }

    // Check for Header Injection
    if (this.containsPatterns(input, SECURITY_PATTERNS.headerInjection)) {
      vulnerabilities.push({
        type: 'header_injection',
        severity: 'medium',
        field: fieldName,
        description: 'Potential Header Injection attack detected',
        payload: this.truncatePayload(input),
        mitigation: 'Remove newline characters from headers'
      });
    }

    // Check for LDAP Injection
    if (this.containsPatterns(input, SECURITY_PATTERNS.ldapInjection)) {
      vulnerabilities.push({
        type: 'ldap_injection',
        severity: 'medium',
        field: fieldName,
        description: 'Potential LDAP Injection attack detected',
        payload: this.truncatePayload(input),
        mitigation: 'Escape LDAP special characters'
      });
    }

    return vulnerabilities;
  }

  /**
   * Check if input contains any of the given patterns
   */
  private containsPatterns(input: string, patterns: RegExp[]): boolean {
    return patterns.some(pattern => pattern.test(input));
  }

  /**
   * Calculate entropy of a string
   */
  private calculateEntropy(str: string): number {
    const freq: { [key: string]: number } = {};
    
    for (const char of str) {
      freq[char] = (freq[char] || 0) + 1;
    }

    let entropy = 0;
    const length = str.length;

    for (const count of Object.values(freq)) {
      const probability = count / length;
      entropy -= probability * Math.log2(probability);
    }

    return entropy;
  }

  /**
   * Calculate security score based on vulnerabilities
   */
  private calculateSecurityScore(vulnerabilities: SecurityVulnerability[]): number {
    let score = 100;

    vulnerabilities.forEach(vuln => {
      switch (vuln.severity) {
        case 'critical':
          score -= 40;
          break;
        case 'high':
          score -= 25;
          break;
        case 'medium':
          score -= 15;
          break;
        case 'low':
          score -= 5;
          break;
      }
    });

    return Math.max(0, score);
  }

  /**
   * Truncate payload for logging
   */
  private truncatePayload(payload: string, maxLength: number = 100): string {
    if (payload.length <= maxLength) {
      return payload;
    }
    return payload.substring(0, maxLength) + '...';
  }

  /**
   * Generate security report
   */
  public generateSecurityReport(config: PaymentConfig, options?: CheckoutOptions): {
    overallScore: number;
    isSecure: boolean;
    configSecurity: SecurityValidationResult;
    optionsSecurity?: SecurityValidationResult;
    summary: string;
  } {
    const configSecurity = this.validatePaymentConfigSecurity(config);
    const optionsSecurity = options ? this.validateCheckoutOptionsSecurity(options) : undefined;

    const overallScore = optionsSecurity 
      ? Math.min(configSecurity.securityScore, optionsSecurity.securityScore)
      : configSecurity.securityScore;

    const isSecure = configSecurity.isSecure && (optionsSecurity?.isSecure ?? true);

    let summary = `Security Score: ${overallScore}/100. `;
    if (isSecure) {
      summary += 'No critical security vulnerabilities detected.';
    } else {
      const totalVulns = configSecurity.vulnerabilities.length + (optionsSecurity?.vulnerabilities.length ?? 0);
      summary += `${totalVulns} security vulnerabilities detected.`;
    }

    return {
      overallScore,
      isSecure,
      configSecurity,
      optionsSecurity,
      summary
    };
  }
}
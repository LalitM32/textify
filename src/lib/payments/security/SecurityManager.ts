import { PaymentErrorHandler, DetailedPaymentErrorType } from '../errors/PaymentErrorHandler';
import type { PaymentConfig } from '../types';

/**
 * Security audit result interface
 */
export interface SecurityAuditResult {
  passed: boolean;
  score: number; // 0-100
  issues: SecurityIssue[];
  recommendations: SecurityRecommendation[];
}

/**
 * Security issue interface
 */
export interface SecurityIssue {
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: 'configuration' | 'validation' | 'encryption' | 'access_control';
  message: string;
  code: string;
  field?: string;
  value?: any;
}

/**
 * Security recommendation interface
 */
export interface SecurityRecommendation {
  priority: 'low' | 'medium' | 'high';
  category: 'configuration' | 'validation' | 'encryption' | 'access_control';
  message: string;
  action: string;
}

/**
 * API key validation result
 */
export interface ApiKeyValidationResult {
  isValid: boolean;
  strength: 'weak' | 'medium' | 'strong';
  issues: string[];
  recommendations: string[];
}

/**
 * Security configuration interface
 */
export interface SecurityConfig {
  enableApiKeyValidation: boolean;
  enableConfigurationAudit: boolean;
  enableRuntimeSecurityChecks: boolean;
  apiKeyMinLength: number;
  apiKeyMaxAge: number; // days
  allowedOrigins: string[];
  blockedIpRanges: string[];
  enableRateLimiting: boolean;
  maxRequestsPerMinute: number;
}

/**
 * Default security configuration
 */
const DEFAULT_SECURITY_CONFIG: SecurityConfig = {
  enableApiKeyValidation: true,
  enableConfigurationAudit: true,
  enableRuntimeSecurityChecks: true,
  apiKeyMinLength: 32,
  apiKeyMaxAge: 365,
  allowedOrigins: [],
  blockedIpRanges: [],
  enableRateLimiting: true,
  maxRequestsPerMinute: 60
};

/**
 * Security manager for payment system security
 */
export class SecurityManager {
  private static instance: SecurityManager;
  private errorHandler: PaymentErrorHandler;
  private securityConfig: SecurityConfig;
  private requestCounts: Map<string, { count: number; resetTime: number }> = new Map();

  private constructor(config?: Partial<SecurityConfig>) {
    this.errorHandler = PaymentErrorHandler.getInstance();
    this.securityConfig = { ...DEFAULT_SECURITY_CONFIG, ...config };
  }

  /**
   * Get singleton instance
   */
  public static getInstance(config?: Partial<SecurityConfig>): SecurityManager {
    if (!SecurityManager.instance) {
      SecurityManager.instance = new SecurityManager(config);
    }
    return SecurityManager.instance;
  }

  /**
   * Perform comprehensive security audit
   */
  public auditSecurity(config: PaymentConfig): SecurityAuditResult {
    const issues: SecurityIssue[] = [];
    const recommendations: SecurityRecommendation[] = [];

    // Audit API key security
    const apiKeyAudit = this.auditApiKeySecurity(config.apiKey, config.mode);
    issues.push(...apiKeyAudit.issues);
    recommendations.push(...apiKeyAudit.recommendations);

    // Audit webhook security
    const webhookAudit = this.auditWebhookSecurity(config.webhookSecret);
    issues.push(...webhookAudit.issues);
    recommendations.push(...webhookAudit.recommendations);

    // Audit configuration security
    const configAudit = this.auditConfigurationSecurity(config);
    issues.push(...configAudit.issues);
    recommendations.push(...configAudit.recommendations);

    // Calculate security score
    const score = this.calculateSecurityScore(issues);

    return {
      passed: score >= 70 && !issues.some(issue => issue.severity === 'critical'),
      score,
      issues,
      recommendations
    };
  }

  /**
   * Validate API key security
   */
  public validateApiKeySecurity(apiKey: string, mode: 'test' | 'live'): ApiKeyValidationResult {
    const issues: string[] = [];
    const recommendations: string[] = [];

    // Check basic format
    if (!apiKey || apiKey.trim() === '') {
      issues.push('API key is missing');
      return {
        isValid: false,
        strength: 'weak',
        issues,
        recommendations: ['Provide a valid API key']
      };
    }

    // Check length (but be more lenient for test keys)
    const minLength = mode === 'test' ? 20 : this.securityConfig.apiKeyMinLength;
    if (apiKey.length < minLength) {
      issues.push(`API key is too short (minimum ${minLength} characters)`);
    }

    // Check mode consistency
    if (mode === 'test' && !apiKey.startsWith('test_')) {
      issues.push('Test mode should use test API key');
    }

    if (mode === 'live' && !apiKey.startsWith('live_')) {
      issues.push('Live mode should use live API key');
    }

    // Check for common weak patterns
    const weakPatterns = [
      /^(test_|live_)?123{3,}/i, // Only flag if there are 3+ consecutive 1,2,3
      /^(test_|live_)?abc{3,}/i, // Only flag if there are 3+ consecutive a,b,c
      /^(test_|live_)?password/i,
      /^(test_|live_)?default/i,
      /^(test_|live_)?sample/i,
      /^(test_|live_)?example/i
    ];

    if (weakPatterns.some(pattern => pattern.test(apiKey))) {
      issues.push('API key appears to be a default or example key');
    }

    // Check entropy (randomness)
    const entropy = this.calculateEntropy(apiKey);
    let strength: 'weak' | 'medium' | 'strong' = 'weak';

    if (entropy > 4.0) {
      strength = 'strong';
    } else if (entropy > 3.0) {
      strength = 'medium';
      recommendations.push('Consider using a more random API key for better security');
    } else {
      recommendations.push('Use a more random API key with higher entropy');
    }

    // Check for repeated characters
    const repeatedChars = this.hasRepeatedCharacters(apiKey);
    if (repeatedChars) {
      issues.push('API key contains repeated character patterns');
      strength = 'weak';
    }

    // Check character diversity
    const diversity = this.calculateCharacterDiversity(apiKey);
    if (diversity < 0.3) {
      issues.push('API key lacks character diversity');
      recommendations.push('Use API keys with mixed letters, numbers, and symbols');
    }

    return {
      isValid: issues.length === 0,
      strength,
      issues,
      recommendations
    };
  }

  /**
   * Check if request is rate limited
   */
  public checkRateLimit(identifier: string): { allowed: boolean; resetTime?: number } {
    if (!this.securityConfig.enableRateLimiting) {
      return { allowed: true };
    }

    const now = Date.now();
    const windowStart = Math.floor(now / 60000) * 60000; // 1-minute window
    const key = `${identifier}-${windowStart}`;

    const current = this.requestCounts.get(key);
    if (!current) {
      this.requestCounts.set(key, { count: 1, resetTime: windowStart + 60000 });
      return { allowed: true };
    }

    if (current.count >= this.securityConfig.maxRequestsPerMinute) {
      return { allowed: false, resetTime: current.resetTime };
    }

    current.count++;
    return { allowed: true };
  }

  /**
   * Validate origin against allowed origins
   */
  public validateOrigin(origin: string): boolean {
    if (this.securityConfig.allowedOrigins.length === 0) {
      return true; // No restrictions
    }

    return this.securityConfig.allowedOrigins.some(allowedOrigin => {
      if (allowedOrigin === '*') return true;
      if (allowedOrigin.startsWith('*.')) {
        const domain = allowedOrigin.substring(2);
        return origin.endsWith(domain);
      }
      return origin === allowedOrigin;
    });
  }

  /**
   * Check if IP is blocked
   */
  public isIpBlocked(ip: string): boolean {
    return this.securityConfig.blockedIpRanges.some(range => {
      return this.ipInRange(ip, range);
    });
  }

  /**
   * Sanitize sensitive data for logging
   */
  public sanitizeForLogging(data: any): any {
    if (typeof data !== 'object' || data === null) {
      return data;
    }

    const sensitiveFields = ['apikey', 'webhooksecret', 'password', 'token', 'secret'];
    const visited = new WeakSet();

    const sanitizeObject = (obj: any): any => {
      if (typeof obj !== 'object' || obj === null) {
        return obj;
      }

      // Handle circular references
      if (visited.has(obj)) {
        return '[Circular Reference]';
      }
      visited.add(obj);

      const result = Array.isArray(obj) ? [] : {};
      
      for (const [key, value] of Object.entries(obj)) {
        const lowerKey = key.toLowerCase();
        
        if (sensitiveFields.some(field => lowerKey.includes(field))) {
          // Mask sensitive data
          if (typeof value === 'string' && value.length > 8) {
            (result as any)[key] = value.substring(0, 4) + '***' + value.substring(value.length - 4);
          } else if (typeof value === 'string') {
            (result as any)[key] = '***';
          } else {
            (result as any)[key] = '***';
          }
        } else if (typeof value === 'object' && value !== null) {
          (result as any)[key] = sanitizeObject(value);
        } else {
          (result as any)[key] = value;
        }
      }
      
      return result;
    };

    return sanitizeObject(data);
  }

  /**
   * Generate secure random string
   */
  public generateSecureString(length: number = 32): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let result = '';
    
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    return result;
  }

  /**
   * Update security configuration
   */
  public updateSecurityConfig(config: Partial<SecurityConfig>): void {
    this.securityConfig = { ...this.securityConfig, ...config };
  }

  /**
   * Get current security configuration
   */
  public getSecurityConfig(): SecurityConfig {
    return { ...this.securityConfig };
  }

  /**
   * Audit API key security
   */
  private auditApiKeySecurity(apiKey: string, mode: 'test' | 'live'): {
    issues: SecurityIssue[];
    recommendations: SecurityRecommendation[];
  } {
    const issues: SecurityIssue[] = [];
    const recommendations: SecurityRecommendation[] = [];

    const validation = this.validateApiKeySecurity(apiKey, mode);

    if (!validation.isValid) {
      validation.issues.forEach(issue => {
        issues.push({
          severity: 'high',
          category: 'configuration',
          message: issue,
          code: 'API_KEY_SECURITY_ISSUE',
          field: 'apiKey'
        });
      });
    }

    if (validation.strength === 'weak') {
      issues.push({
        severity: 'medium',
        category: 'configuration',
        message: 'API key has weak security strength',
        code: 'WEAK_API_KEY',
        field: 'apiKey'
      });
    }

    validation.recommendations.forEach(rec => {
      recommendations.push({
        priority: 'high',
        category: 'configuration',
        message: rec,
        action: 'Update API key configuration'
      });
    });

    return { issues, recommendations };
  }

  /**
   * Audit webhook security
   */
  private auditWebhookSecurity(webhookSecret: string): {
    issues: SecurityIssue[];
    recommendations: SecurityRecommendation[];
  } {
    const issues: SecurityIssue[] = [];
    const recommendations: SecurityRecommendation[] = [];

    if (!webhookSecret || webhookSecret.length < 16) {
      issues.push({
        severity: 'high',
        category: 'configuration',
        message: 'Webhook secret is too short or missing',
        code: 'WEAK_WEBHOOK_SECRET',
        field: 'webhookSecret'
      });

      recommendations.push({
        priority: 'high',
        category: 'configuration',
        message: 'Use a strong webhook secret with at least 16 characters',
        action: 'Update webhook secret'
      });
    }

    const entropy = this.calculateEntropy(webhookSecret);
    if (entropy < 3.5) {
      issues.push({
        severity: 'medium',
        category: 'configuration',
        message: 'Webhook secret has low entropy',
        code: 'LOW_ENTROPY_WEBHOOK_SECRET',
        field: 'webhookSecret'
      });
    }

    return { issues, recommendations };
  }

  /**
   * Audit configuration security
   */
  private auditConfigurationSecurity(config: PaymentConfig): {
    issues: SecurityIssue[];
    recommendations: SecurityRecommendation[];
  } {
    const issues: SecurityIssue[] = [];
    const recommendations: SecurityRecommendation[] = [];

    // Check for development configurations in production
    if (config.mode === 'live') {
      if (config.apiKey.includes('test') || config.apiKey.includes('dev')) {
        issues.push({
          severity: 'critical',
          category: 'configuration',
          message: 'Production mode using development-like API key',
          code: 'DEV_KEY_IN_PRODUCTION',
          field: 'apiKey'
        });
      }
    }

    // Check for insecure configurations
    if (config.mode === 'test' && config.apiKey.includes('live')) {
      issues.push({
        severity: 'medium',
        category: 'configuration',
        message: 'Test mode using production-like API key',
        code: 'PROD_KEY_IN_TEST',
        field: 'apiKey'
      });
    }

    return { issues, recommendations };
  }

  /**
   * Calculate security score based on issues
   */
  private calculateSecurityScore(issues: SecurityIssue[]): number {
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

    return Math.max(0, score);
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
   * Check for repeated characters
   */
  private hasRepeatedCharacters(str: string): boolean {
    // Check for 3 or more consecutive identical characters
    return /(.)\1{2,}/.test(str);
  }

  /**
   * Calculate character diversity
   */
  private calculateCharacterDiversity(str: string): number {
    const uniqueChars = new Set(str).size;
    return uniqueChars / str.length;
  }

  /**
   * Check if IP is in range
   */
  private ipInRange(ip: string, range: string): boolean {
    // Simple implementation for IPv4 CIDR ranges
    if (!range.includes('/')) {
      return ip === range;
    }

    const [rangeIp, prefixLength] = range.split('/');
    const prefixLen = parseInt(prefixLength, 10);

    const ipToNumber = (ipStr: string): number => {
      return ipStr.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0) >>> 0;
    };

    const ipNum = ipToNumber(ip);
    const rangeNum = ipToNumber(rangeIp);
    const mask = (0xffffffff << (32 - prefixLen)) >>> 0;

    return (ipNum & mask) === (rangeNum & mask);
  }

  /**
   * Clean up old rate limit entries
   */
  private cleanupRateLimitEntries(): void {
    const now = Date.now();
    for (const [key, data] of this.requestCounts.entries()) {
      if (now > data.resetTime) {
        this.requestCounts.delete(key);
      }
    }
  }
}

/**
 * Utility function to perform security audit
 */
export function auditPaymentSecurity(config: PaymentConfig): SecurityAuditResult {
  const securityManager = SecurityManager.getInstance();
  return securityManager.auditSecurity(config);
}

/**
 * Utility function to validate API key security
 */
export function validateApiKeySecurity(apiKey: string, mode: 'test' | 'live'): ApiKeyValidationResult {
  const securityManager = SecurityManager.getInstance();
  return securityManager.validateApiKeySecurity(apiKey, mode);
}
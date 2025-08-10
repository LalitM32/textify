/**
 * Enhanced API Key Validator with comprehensive security checks
 */
export interface ApiKeyValidationResult {
  isValid: boolean;
  strength: 'very_weak' | 'weak' | 'medium' | 'strong' | 'very_strong';
  score: number; // 0-100
  issues: ApiKeyIssue[];
  recommendations: string[];
  metadata: ApiKeyMetadata;
}

export interface ApiKeyIssue {
  severity: 'low' | 'medium' | 'high' | 'critical';
  code: string;
  message: string;
  details?: any;
}

export interface ApiKeyMetadata {
  length: number;
  entropy: number;
  characterDiversity: number;
  hasPrefix: boolean;
  prefix?: string;
  estimatedStrength: string;
  timeToBreak?: string;
}

/**
 * API Key security patterns and checks
 */
const WEAK_PATTERNS = [
  // Common weak patterns
  /^(test_|live_)?123+/i,
  /^(test_|live_)?abc+/i,
  /^(test_|live_)?password/i,
  /^(test_|live_)?default/i,
  /^(test_|live_)?sample/i,
  /^(test_|live_)?example/i,
  /^(test_|live_)?demo/i,
  /^(test_|live_)?placeholder/i,
  
  // Sequential patterns
  /^(test_|live_)?.*?(012|123|234|345|456|567|678|789|890)/i,
  /^(test_|live_)?.*?(abc|bcd|cde|def|efg|fgh|ghi|hij|ijk)/i,
  
  // Repeated patterns
  /^(test_|live_)?.*?(.)\1{3,}/i, // 4+ repeated characters
  /^(test_|live_)?.*?(..)\1{2,}/i, // 3+ repeated pairs
  
  // Dictionary words
  /^(test_|live_)?.*?(admin|user|guest|root|test|prod|dev|staging)/i,
  
  // Date patterns
  /^(test_|live_)?.*?(19|20)\d{2}/i, // Years
  /^(test_|live_)?.*?(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/i, // Dates
];

const SUSPICIOUS_PATTERNS = [
  // Potential leaked keys
  /^(test_|live_)?sk_[a-f0-9]{32}$/i, // Stripe-like pattern
  /^(test_|live_)?pk_[a-f0-9]{32}$/i, // Public key pattern
  /^(test_|live_)?rk_[a-f0-9]{32}$/i, // Restricted key pattern
  
  // Base64 encoded patterns
  /^(test_|live_)?[A-Za-z0-9+\/]{40,}={0,2}$/,
  
  // JWT-like patterns
  /^(test_|live_)?[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/,
];

/**
 * Character sets for diversity analysis
 */
const CHARACTER_SETS = {
  lowercase: /[a-z]/g,
  uppercase: /[A-Z]/g,
  digits: /[0-9]/g,
  special: /[^a-zA-Z0-9]/g,
  hexadecimal: /[0-9a-fA-F]/g,
  base64: /[A-Za-z0-9+\/=]/g,
};

export class ApiKeyValidator {
  private static instance: ApiKeyValidator;

  private constructor() {}

  /**
   * Get singleton instance
   */
  public static getInstance(): ApiKeyValidator {
    if (!ApiKeyValidator.instance) {
      ApiKeyValidator.instance = new ApiKeyValidator();
    }
    return ApiKeyValidator.instance;
  }

  /**
   * Validate API key with comprehensive security analysis
   */
  public validateApiKey(apiKey: string, mode: 'test' | 'live'): ApiKeyValidationResult {
    const issues: ApiKeyIssue[] = [];
    const recommendations: string[] = [];

    // Basic validation
    if (!apiKey || typeof apiKey !== 'string') {
      return {
        isValid: false,
        strength: 'very_weak',
        score: 0,
        issues: [{
          severity: 'critical',
          code: 'MISSING_API_KEY',
          message: 'API key is missing or invalid'
        }],
        recommendations: ['Provide a valid API key'],
        metadata: this.generateMetadata('')
      };
    }

    const trimmedKey = apiKey.trim();
    if (trimmedKey !== apiKey) {
      issues.push({
        severity: 'medium',
        code: 'WHITESPACE_IN_KEY',
        message: 'API key contains leading or trailing whitespace'
      });
      recommendations.push('Remove whitespace from API key');
    }

    // Generate metadata
    const metadata = this.generateMetadata(trimmedKey);

    // Length validation
    this.validateLength(trimmedKey, mode, issues, recommendations);

    // Prefix validation
    this.validatePrefix(trimmedKey, mode, issues, recommendations);

    // Pattern analysis
    this.analyzePatterns(trimmedKey, issues, recommendations);

    // Entropy analysis
    this.analyzeEntropy(metadata.entropy, issues, recommendations);

    // Character diversity analysis
    this.analyzeCharacterDiversity(metadata.characterDiversity, issues, recommendations);

    // Security strength assessment
    this.assessSecurityStrength(trimmedKey, issues, recommendations);

    // Calculate overall score and strength
    const score = this.calculateScore(issues, metadata);
    const strength = this.determineStrength(score, issues);

    return {
      isValid: !issues.some(issue => issue.severity === 'critical'),
      strength,
      score,
      issues,
      recommendations,
      metadata
    };
  }

  /**
   * Validate API key length
   */
  private validateLength(apiKey: string, mode: 'test' | 'live', issues: ApiKeyIssue[], recommendations: string[]): void {
    const minLength = mode === 'test' ? 20 : 32;
    const maxLength = 200;

    if (apiKey.length < minLength) {
      issues.push({
        severity: 'critical',
        code: 'KEY_TOO_SHORT',
        message: `API key is too short (${apiKey.length} characters, minimum ${minLength})`,
        details: { length: apiKey.length, minimum: minLength }
      });
      recommendations.push(`Use an API key with at least ${minLength} characters`);
    }

    if (apiKey.length > maxLength) {
      issues.push({
        severity: 'medium',
        code: 'KEY_TOO_LONG',
        message: `API key is unusually long (${apiKey.length} characters, maximum ${maxLength})`,
        details: { length: apiKey.length, maximum: maxLength }
      });
      recommendations.push('Verify API key length is correct');
    }

    // Optimal length recommendations
    if (apiKey.length >= minLength && apiKey.length < 40) {
      recommendations.push('Consider using a longer API key for better security');
    }
  }

  /**
   * Validate API key prefix
   */
  private validatePrefix(apiKey: string, mode: 'test' | 'live', issues: ApiKeyIssue[], recommendations: string[]): void {
    const expectedPrefix = mode === 'test' ? 'test_' : 'live_';
    const wrongPrefix = mode === 'test' ? 'live_' : 'test_';

    if (!apiKey.startsWith(expectedPrefix)) {
      if (apiKey.startsWith(wrongPrefix)) {
        issues.push({
          severity: 'critical',
          code: 'WRONG_MODE_PREFIX',
          message: `${mode} mode requires API key with "${expectedPrefix}" prefix, found "${wrongPrefix}"`,
          details: { expected: expectedPrefix, found: wrongPrefix }
        });
        recommendations.push(`Use ${mode} API key with correct prefix`);
      } else {
        issues.push({
          severity: 'high',
          code: 'MISSING_PREFIX',
          message: `API key should start with "${expectedPrefix}" for ${mode} mode`,
          details: { expected: expectedPrefix }
        });
        recommendations.push(`Ensure API key starts with "${expectedPrefix}"`);
      }
    }
  }

  /**
   * Analyze API key patterns for security issues
   */
  private analyzePatterns(apiKey: string, issues: ApiKeyIssue[], recommendations: string[]): void {
    // Check for weak patterns
    for (const pattern of WEAK_PATTERNS) {
      if (pattern.test(apiKey)) {
        issues.push({
          severity: 'high',
          code: 'WEAK_PATTERN_DETECTED',
          message: 'API key contains weak or predictable patterns',
          details: { pattern: pattern.source }
        });
        recommendations.push('Use a more random API key without predictable patterns');
        break; // Only report one weak pattern to avoid spam
      }
    }

    // Check for suspicious patterns
    for (const pattern of SUSPICIOUS_PATTERNS) {
      if (pattern.test(apiKey)) {
        issues.push({
          severity: 'medium',
          code: 'SUSPICIOUS_PATTERN',
          message: 'API key matches suspicious pattern that might indicate a leaked or example key',
          details: { pattern: pattern.source }
        });
        recommendations.push('Verify this is a legitimate API key and not an example');
        break;
      }
    }

    // Check for repeated characters
    const repeatedChars = this.findRepeatedCharacters(apiKey);
    if (repeatedChars.length > 0) {
      issues.push({
        severity: 'medium',
        code: 'REPEATED_CHARACTERS',
        message: 'API key contains repeated character sequences',
        details: { repeatedSequences: repeatedChars }
      });
      recommendations.push('Use API key with more random character distribution');
    }

    // Check for keyboard patterns
    if (this.containsKeyboardPatterns(apiKey)) {
      issues.push({
        severity: 'high',
        code: 'KEYBOARD_PATTERN',
        message: 'API key contains keyboard patterns (qwerty, asdf, etc.)',
      });
      recommendations.push('Avoid using keyboard patterns in API keys');
    }
  }

  /**
   * Analyze entropy of API key
   */
  private analyzeEntropy(entropy: number, issues: ApiKeyIssue[], recommendations: string[]): void {
    if (entropy < 2.0) {
      issues.push({
        severity: 'critical',
        code: 'VERY_LOW_ENTROPY',
        message: `API key has very low entropy (${entropy.toFixed(2)} bits per character)`,
        details: { entropy }
      });
      recommendations.push('Use a much more random API key');
    } else if (entropy < 3.0) {
      issues.push({
        severity: 'high',
        code: 'LOW_ENTROPY',
        message: `API key has low entropy (${entropy.toFixed(2)} bits per character)`,
        details: { entropy }
      });
      recommendations.push('Use a more random API key');
    } else if (entropy < 4.0) {
      issues.push({
        severity: 'medium',
        code: 'MODERATE_ENTROPY',
        message: `API key has moderate entropy (${entropy.toFixed(2)} bits per character)`,
        details: { entropy }
      });
      recommendations.push('Consider using a more random API key for better security');
    }
  }

  /**
   * Analyze character diversity
   */
  private analyzeCharacterDiversity(diversity: number, issues: ApiKeyIssue[], recommendations: string[]): void {
    if (diversity < 0.2) {
      issues.push({
        severity: 'high',
        code: 'LOW_CHARACTER_DIVERSITY',
        message: `API key has low character diversity (${(diversity * 100).toFixed(1)}%)`,
        details: { diversity }
      });
      recommendations.push('Use API key with more diverse characters');
    } else if (diversity < 0.4) {
      issues.push({
        severity: 'medium',
        code: 'MODERATE_CHARACTER_DIVERSITY',
        message: `API key has moderate character diversity (${(diversity * 100).toFixed(1)}%)`,
        details: { diversity }
      });
      recommendations.push('Consider using API key with more character variety');
    }
  }

  /**
   * Assess overall security strength
   */
  private assessSecurityStrength(apiKey: string, issues: ApiKeyIssue[], recommendations: string[]): void {
    // Check for common compromised patterns
    if (this.looksLikeExampleKey(apiKey)) {
      issues.push({
        severity: 'critical',
        code: 'EXAMPLE_KEY_DETECTED',
        message: 'API key appears to be an example or placeholder key'
      });
      recommendations.push('Replace with a real API key from your payment provider');
    }

    // Check for potential data leaks
    if (this.containsPotentialPII(apiKey)) {
      issues.push({
        severity: 'high',
        code: 'POTENTIAL_PII_IN_KEY',
        message: 'API key may contain personally identifiable information'
      });
      recommendations.push('Ensure API key does not contain personal information');
    }

    // Check for timestamp patterns
    if (this.containsTimestampPatterns(apiKey)) {
      issues.push({
        severity: 'medium',
        code: 'TIMESTAMP_PATTERN',
        message: 'API key contains timestamp-like patterns'
      });
      recommendations.push('Avoid using timestamps in API keys');
    }
  }

  /**
   * Generate metadata about the API key
   */
  private generateMetadata(apiKey: string): ApiKeyMetadata {
    const entropy = this.calculateEntropy(apiKey);
    const characterDiversity = this.calculateCharacterDiversity(apiKey);
    const hasPrefix = /^(test_|live_)/.test(apiKey);
    const prefix = hasPrefix ? apiKey.match(/^(test_|live_)/)?.[1] : undefined;

    return {
      length: apiKey.length,
      entropy,
      characterDiversity,
      hasPrefix,
      prefix,
      estimatedStrength: this.estimateStrength(entropy, characterDiversity, apiKey.length),
      timeToBreak: this.estimateTimeToBreak(entropy, apiKey.length)
    };
  }

  /**
   * Calculate entropy of a string
   */
  private calculateEntropy(str: string): number {
    if (!str) return 0;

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
   * Calculate character diversity
   */
  private calculateCharacterDiversity(str: string): number {
    if (!str) return 0;
    const uniqueChars = new Set(str).size;
    return uniqueChars / str.length;
  }

  /**
   * Find repeated character sequences
   */
  private findRepeatedCharacters(str: string): string[] {
    const repeated: string[] = [];
    
    // Find 3+ repeated characters
    const matches = str.match(/(.)\1{2,}/g);
    if (matches) {
      repeated.push(...matches);
    }

    // Find repeated pairs
    const pairMatches = str.match(/(..)\1{1,}/g);
    if (pairMatches) {
      repeated.push(...pairMatches);
    }

    return repeated;
  }

  /**
   * Check for keyboard patterns
   */
  private containsKeyboardPatterns(str: string): boolean {
    const keyboardPatterns = [
      /qwerty/i, /asdf/i, /zxcv/i,
      /123456/i, /abcdef/i,
      /qwertz/i, /azerty/i // International keyboards
    ];

    return keyboardPatterns.some(pattern => pattern.test(str));
  }

  /**
   * Check if key looks like an example
   */
  private looksLikeExampleKey(apiKey: string): boolean {
    const examplePatterns = [
      /example/i, /sample/i, /demo/i, /placeholder/i,
      /your.*key/i, /replace.*this/i, /insert.*here/i,
      /xxx+/i, /yyy+/i, /zzz+/i
    ];

    return examplePatterns.some(pattern => pattern.test(apiKey));
  }

  /**
   * Check for potential PII in key
   */
  private containsPotentialPII(apiKey: string): boolean {
    const piiPatterns = [
      /\b\d{3}-?\d{2}-?\d{4}\b/, // SSN-like
      /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/, // Credit card-like
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/, // Email-like
      /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/ // Phone-like
    ];

    return piiPatterns.some(pattern => pattern.test(apiKey));
  }

  /**
   * Check for timestamp patterns
   */
  private containsTimestampPatterns(apiKey: string): boolean {
    const timestampPatterns = [
      /\b(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\b/, // YYYYMMDD
      /\b\d{10}\b/, // Unix timestamp
      /\b\d{13}\b/, // Unix timestamp in milliseconds
    ];

    return timestampPatterns.some(pattern => pattern.test(apiKey));
  }

  /**
   * Estimate strength based on entropy and diversity
   */
  private estimateStrength(entropy: number, diversity: number, length: number): string {
    const score = (entropy * 0.4) + (diversity * 100 * 0.3) + (Math.min(length, 64) * 0.3);
    
    if (score < 20) return 'Very Weak';
    if (score < 40) return 'Weak';
    if (score < 60) return 'Moderate';
    if (score < 80) return 'Strong';
    return 'Very Strong';
  }

  /**
   * Estimate time to break the key
   */
  private estimateTimeToBreak(entropy: number, length: number): string {
    // Simplified calculation assuming 1 billion attempts per second
    const totalCombinations = Math.pow(2, entropy * length);
    const attemptsPerSecond = 1e9;
    const secondsToBreak = totalCombinations / (2 * attemptsPerSecond); // Average case

    if (secondsToBreak < 60) return 'Less than 1 minute';
    if (secondsToBreak < 3600) return `${Math.round(secondsToBreak / 60)} minutes`;
    if (secondsToBreak < 86400) return `${Math.round(secondsToBreak / 3600)} hours`;
    if (secondsToBreak < 31536000) return `${Math.round(secondsToBreak / 86400)} days`;
    if (secondsToBreak < 31536000000) return `${Math.round(secondsToBreak / 31536000)} years`;
    return 'Centuries or more';
  }

  /**
   * Calculate overall security score
   */
  private calculateScore(issues: ApiKeyIssue[], metadata: ApiKeyMetadata): number {
    let score = 100;

    // Deduct points for issues
    issues.forEach(issue => {
      switch (issue.severity) {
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

    // Bonus points for good characteristics
    if (metadata.entropy > 4.0) score += 10;
    if (metadata.characterDiversity > 0.5) score += 10;
    if (metadata.length > 40) score += 5;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Determine strength category based on score and issues
   */
  private determineStrength(score: number, issues: ApiKeyIssue[]): 'very_weak' | 'weak' | 'medium' | 'strong' | 'very_strong' {
    // Critical issues always result in very weak
    if (issues.some(issue => issue.severity === 'critical')) {
      return 'very_weak';
    }

    if (score < 20) return 'very_weak';
    if (score < 40) return 'weak';
    if (score < 60) return 'medium';
    if (score < 80) return 'strong';
    return 'very_strong';
  }

  /**
   * Generate security recommendations based on analysis
   */
  public generateSecurityRecommendations(result: ApiKeyValidationResult): string[] {
    const recommendations: string[] = [...result.recommendations];

    // Add general recommendations based on strength
    if (result.strength === 'very_weak' || result.strength === 'weak') {
      recommendations.push('Generate a new API key from your payment provider');
      recommendations.push('Ensure the new key has high entropy and randomness');
    }

    if (result.metadata.length < 32) {
      recommendations.push('Use API keys with at least 32 characters for better security');
    }

    if (result.metadata.entropy < 4.0) {
      recommendations.push('Request a new API key with higher randomness');
    }

    if (result.metadata.characterDiversity < 0.4) {
      recommendations.push('Use API keys with more diverse character sets');
    }

    // Remove duplicates
    return [...new Set(recommendations)];
  }
}
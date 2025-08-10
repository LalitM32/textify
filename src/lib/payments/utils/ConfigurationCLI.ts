import { ConfigurationManager } from '../ConfigurationManager';
import { ConfigurationValidator } from './ConfigurationValidator';

export class ConfigurationCLI {
  private configManager: ConfigurationManager;
  private validator: ConfigurationValidator;

  constructor() {
    this.configManager = new ConfigurationManager();
    this.validator = ConfigurationValidator.getInstance();
  }

  /**
   * Run comprehensive configuration check
   */
  public runConfigurationCheck(): void {
    console.log('🔍 Running Dodo Payments Configuration Check...\n');

    // Basic configuration info
    this.displayBasicInfo();

    // Validation results
    this.displayValidationResults();

    // Security audit
    this.displaySecurityAudit();

    // Feature flags
    this.displayFeatureFlags();

    // Recommendations
    this.displayRecommendations();

    // Common mistakes
    this.displayCommonMistakes();

    console.log('\n✅ Configuration check complete!');
  }

  /**
   * Display basic configuration information
   */
  private displayBasicInfo(): void {
    console.log('📋 Basic Configuration:');
    console.log(`   Environment: ${this.configManager.getCurrentEnvironment()}`);
    console.log(`   Mode: ${this.configManager.getCurrentMode()}`);
    console.log(`   API Keys Valid: ${this.configManager.validateApiKeys() ? '✅' : '❌'}`);
    console.log(`   Webhook URL: ${this.configManager.getWebhookUrl()}`);
    console.log('');
  }

  /**
   * Display validation results
   */
  private displayValidationResults(): void {
    console.log('🔍 Configuration Validation:');
    
    const validation = this.configManager.getComprehensiveValidation();
    
    if (validation.isValid) {
      console.log('   ✅ All validations passed');
    } else {
      console.log('   ❌ Validation errors found:');
      validation.errors.forEach(error => {
        console.log(`      • ${error.field}: ${error.message} (${error.code})`);
      });
    }

    if (validation.warnings.length > 0) {
      console.log('   ⚠️  Warnings:');
      validation.warnings.forEach(warning => {
        console.log(`      • ${warning.field}: ${warning.message}`);
        console.log(`        Recommendation: ${warning.recommendation}`);
      });
    }

    console.log('');
  }

  /**
   * Display security audit results
   */
  private displaySecurityAudit(): void {
    console.log('🔒 Security Audit:');
    
    const audit = this.configManager.getSecurityAudit();
    
    if (audit.passed) {
      console.log('   ✅ Security audit passed');
    } else {
      console.log('   ❌ Security issues found:');
      audit.issues.forEach((issue: any) => {
        const icon = issue.severity === 'critical' ? '🚨' : issue.severity === 'high' ? '⚠️' : 'ℹ️';
        console.log(`      ${icon} ${issue.message} (${issue.severity})`);
      });
    }

    console.log('');
  }

  /**
   * Display feature flags status
   */
  private displayFeatureFlags(): void {
    console.log('🚩 Feature Flags:');
    
    const flags = this.configManager.getFeatureFlags();
    
    Object.entries(flags).forEach(([key, value]) => {
      const icon = value ? '✅' : '❌';
      console.log(`   ${icon} ${key}: ${value}`);
    });

    const flagsValidation = this.configManager.getFeatureFlagsValidation();
    if (flagsValidation.warnings.length > 0) {
      console.log('   ⚠️  Feature flag warnings:');
      flagsValidation.warnings.forEach(warning => {
        console.log(`      • ${warning.message}`);
      });
    }

    console.log('');
  }

  /**
   * Display configuration recommendations
   */
  private displayRecommendations(): void {
    const recommendations = this.configManager.getConfigurationRecommendations();
    
    if (recommendations.length > 0) {
      console.log('💡 Recommendations:');
      recommendations.forEach(recommendation => {
        console.log(`   • ${recommendation}`);
      });
      console.log('');
    }
  }

  /**
   * Display common mistakes
   */
  private displayCommonMistakes(): void {
    const mistakes = this.configManager.checkCommonMistakes();
    
    if (mistakes.length > 0) {
      console.log('⚠️  Common Mistakes Detected:');
      mistakes.forEach(mistake => {
        console.log(`   • ${mistake}`);
      });
      console.log('');
    }
  }

  /**
   * Display environment-specific configuration
   */
  public displayEnvironmentConfig(environment: 'development' | 'production'): void {
    console.log(`🌍 ${environment.charAt(0).toUpperCase() + environment.slice(1)} Environment Configuration:`);
    
    const isValid = this.configManager.validateEnvironmentConfig(environment);
    console.log(`   Valid: ${isValid ? '✅' : '❌'}`);
    
    if (!isValid) {
      const errors = this.configManager.getConfigurationErrors();
      console.log('   Errors:');
      errors.forEach(error => {
        console.log(`      • ${error}`);
      });
    }

    console.log('');
  }

  /**
   * Test webhook connectivity
   */
  public async testWebhookConnectivity(): Promise<void> {
    console.log('🔗 Testing Webhook Connectivity...');
    
    const webhookUrl = this.configManager.getWebhookUrl();
    
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'test',
          data: { test: true }
        })
      });

      if (response.ok) {
        console.log('   ✅ Webhook endpoint is accessible');
      } else {
        console.log(`   ❌ Webhook endpoint returned ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.log(`   ❌ Webhook endpoint is not accessible: ${error}`);
    }

    console.log('');
  }

  /**
   * Generate configuration report
   */
  public generateConfigurationReport(): string {
    const report = {
      timestamp: new Date().toISOString(),
      environment: this.configManager.getCurrentEnvironment(),
      mode: this.configManager.getCurrentMode(),
      validation: this.configManager.getComprehensiveValidation(),
      security: this.configManager.getSecurityAudit(),
      featureFlags: this.configManager.getFeatureFlags(),
      recommendations: this.configManager.getConfigurationRecommendations(),
      commonMistakes: this.configManager.checkCommonMistakes()
    };

    return JSON.stringify(report, null, 2);
  }

  /**
   * Quick health check
   */
  public quickHealthCheck(): boolean {
    const validation = this.configManager.getComprehensiveValidation();
    const security = this.configManager.getSecurityAudit();
    const apiKeysValid = this.configManager.validateApiKeys();

    return validation.isValid && security.passed && apiKeysValid;
  }
}

// Export a singleton instance for easy use
export const configCLI = new ConfigurationCLI();

// Console utility functions for development
if (typeof window !== 'undefined') {
  (window as any).dodoPaymentsConfig = {
    check: () => configCLI.runConfigurationCheck(),
    health: () => configCLI.quickHealthCheck(),
    report: () => console.log(configCLI.generateConfigurationReport()),
    testWebhook: () => configCLI.testWebhookConnectivity()
  };
}
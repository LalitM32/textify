import { PaymentConfig } from '@/types/payment';

/**
 * Payment configuration utility for Dodo Payments
 */
export class PaymentConfigManager {
  private static instance: PaymentConfigManager;
  private config: PaymentConfig;

  private constructor() {
    this.config = this.loadConfig();
  }

  public static getInstance(): PaymentConfigManager {
    if (!PaymentConfigManager.instance) {
      PaymentConfigManager.instance = new PaymentConfigManager();
    }
    return PaymentConfigManager.instance;
  }

  private loadConfig(): PaymentConfig {
    const mode = (import.meta.env.VITE_DODO_PAYMENTS_MODE as 'test' | 'live') || 'test';
    
    const apiKey = mode === 'test' 
      ? import.meta.env.VITE_DODO_PAYMENTS_API_KEY_TEST
      : import.meta.env.VITE_DODO_PAYMENTS_API_KEY_LIVE;

    if (!apiKey) {
      throw new Error(`Dodo Payments API key not found for ${mode} mode`);
    }

    return {
      apiKey,
      mode,
      webhookSecret: import.meta.env.VITE_DODO_PAYMENTS_WEBHOOK_SECRET,
    };
  }

  public getConfig(): PaymentConfig {
    return { ...this.config };
  }

  public getApiKey(): string {
    return this.config.apiKey;
  }

  public getMode(): 'test' | 'live' {
    return this.config.mode;
  }

  public getWebhookSecret(): string | undefined {
    return this.config.webhookSecret;
  }

  public isTestMode(): boolean {
    return this.config.mode === 'test';
  }

  public isLiveMode(): boolean {
    return this.config.mode === 'live';
  }

  /**
   * Validates that all required configuration is present
   */
  public validateConfig(): void {
    if (!this.config.apiKey) {
      throw new Error('Dodo Payments API key is required');
    }

    if (!['test', 'live'].includes(this.config.mode)) {
      throw new Error('Dodo Payments mode must be either "test" or "live"');
    }
  }
}

// Export a singleton instance for easy access
export const paymentConfig = PaymentConfigManager.getInstance();
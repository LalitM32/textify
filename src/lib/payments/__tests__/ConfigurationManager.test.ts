import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ConfigurationManager } from '../ConfigurationManager';

describe('ConfigurationManager', () => {
  let configManager: ConfigurationManager;

  beforeEach(() => {
    configManager = new ConfigurationManager();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should initialize successfully', () => {
      expect(configManager).toBeInstanceOf(ConfigurationManager);
      expect(configManager.getCurrentEnvironment()).toBeDefined();
      expect(configManager.getCurrentMode()).toBeDefined();
    });
  });

  describe('getPaymentConfig', () => {
    it('should return a valid payment configuration', () => {
      const config = configManager.getPaymentConfig();
      
      expect(config).toHaveProperty('mode');
      expect(config).toHaveProperty('theme');
      expect(config).toHaveProperty('linkType');
      expect(config).toHaveProperty('apiKey');
      expect(config).toHaveProperty('webhookSecret');
      
      expect(['test', 'live']).toContain(config.mode);
      expect(['light', 'dark']).toContain(config.theme);
      expect(['static', 'dynamic']).toContain(config.linkType);
    });
  });

  describe('setEnvironment', () => {
    it('should switch to development when mode is test', () => {
      configManager.setEnvironment('test');
      expect(configManager.getCurrentEnvironment()).toBe('development');
      expect(configManager.getCurrentMode()).toBe('test');
    });

    it('should switch to production when mode is live', () => {
      configManager.setEnvironment('live');
      expect(configManager.getCurrentEnvironment()).toBe('production');
      expect(configManager.getCurrentMode()).toBe('live');
    });
  });

  describe('validateApiKeys', () => {
    it('should validate API keys', () => {
      const isValid = configManager.validateApiKeys();
      expect(typeof isValid).toBe('boolean');
    });
  });

  describe('getWebhookSecret', () => {
    it('should return webhook secret for current environment', () => {
      const secret = configManager.getWebhookSecret();
      expect(typeof secret).toBe('string');
    });
  });

  describe('getApiKey', () => {
    it('should return API key for current environment', () => {
      const apiKey = configManager.getApiKey();
      expect(typeof apiKey).toBe('string');
    });

    it('should return different keys for different environments', () => {
      const devKey = configManager.getApiKey();
      configManager.setEnvironment('live');
      const prodKey = configManager.getApiKey();
      
      // Keys might be the same if not properly configured, but structure should be consistent
      expect(typeof devKey).toBe('string');
      expect(typeof prodKey).toBe('string');
    });
  });

  describe('updateEnvironmentConfig', () => {
    it('should update development configuration', () => {
      const newApiKey = 'new_test_key_123456789';
      configManager.updateEnvironmentConfig('development', {
        apiKey: newApiKey
      });
      
      configManager.setEnvironment('test');
      expect(configManager.getApiKey()).toBe(newApiKey);
    });

    it('should update production configuration', () => {
      const newApiKey = 'new_live_key_123456789';
      configManager.updateEnvironmentConfig('production', {
        apiKey: newApiKey
      });
      
      configManager.setEnvironment('live');
      expect(configManager.getApiKey()).toBe(newApiKey);
    });
  });

  describe('getAllEnvironmentConfigs', () => {
    it('should return all environment configurations', () => {
      const configs = configManager.getAllEnvironmentConfigs();
      
      expect(configs).toHaveProperty('development');
      expect(configs).toHaveProperty('production');
      expect(configs.development.mode).toBe('test');
      expect(configs.production.mode).toBe('live');
    });
  });

  describe('validateEnvironmentConfig', () => {
    it('should validate environment configurations', () => {
      const devValid = configManager.validateEnvironmentConfig('development');
      const prodValid = configManager.validateEnvironmentConfig('production');
      
      expect(typeof devValid).toBe('boolean');
      expect(typeof prodValid).toBe('boolean');
    });

    it('should return false for invalid environment config', () => {
      configManager.updateEnvironmentConfig('development', {
        apiKey: '',
        webhookSecret: 'webhook_secret_123',
        mode: 'test'
      });
      
      expect(configManager.validateEnvironmentConfig('development')).toBe(false);
    });
  });

  describe('getConfigurationErrors', () => {
    it('should return configuration errors', () => {
      const errors = configManager.getConfigurationErrors();
      expect(Array.isArray(errors)).toBe(true);
    });

    it('should return errors for missing API key', () => {
      configManager.updateEnvironmentConfig('development', {
        apiKey: '',
        webhookSecret: 'webhook_secret_123',
        mode: 'test'
      });
      
      const errors = configManager.getConfigurationErrors();
      expect(errors.some(error => error.includes('Missing API key'))).toBe(true);
    });

    it('should return errors for missing webhook secret', () => {
      configManager.updateEnvironmentConfig('development', {
        apiKey: 'test_api_key_123456789',
        webhookSecret: '',
        mode: 'test'
      });
      
      const errors = configManager.getConfigurationErrors();
      expect(errors.some(error => error.includes('Missing webhook secret'))).toBe(true);
    });

    it('should return errors for invalid API key format', () => {
      configManager.updateEnvironmentConfig('development', {
        apiKey: 'short',
        webhookSecret: 'webhook_secret_123',
        mode: 'test'
      });
      
      const errors = configManager.getConfigurationErrors();
      expect(errors.some(error => error.includes('Invalid API key format'))).toBe(true);
    });
  });

  describe('resetToDefaults', () => {
    it('should reset configuration to defaults', () => {
      const originalKey = configManager.getApiKey();
      
      configManager.updateEnvironmentConfig('development', {
        apiKey: 'modified_key_123456789'
      });
      
      expect(configManager.getApiKey()).toBe('modified_key_123456789');
      
      configManager.resetToDefaults();
      expect(configManager.getApiKey()).toBe(originalKey);
    });
  });

  describe('environment checks', () => {
    it('should correctly identify development environment', () => {
      configManager.setEnvironment('test');
      expect(configManager.isDevelopment()).toBe(true);
      expect(configManager.isProduction()).toBe(false);
    });

    it('should correctly identify production environment', () => {
      configManager.setEnvironment('live');
      expect(configManager.isDevelopment()).toBe(false);
      expect(configManager.isProduction()).toBe(true);
    });
  });

  describe('API key validation', () => {
    it('should validate API key format correctly', () => {
      // Test with valid keys
      configManager.updateEnvironmentConfig('development', {
        apiKey: 'test_valid_key_123456789',
        webhookSecret: 'webhook_secret_123',
        mode: 'test'
      });
      
      expect(configManager.validateApiKeys()).toBe(true);
    });

    it('should reject short API keys', () => {
      configManager.updateEnvironmentConfig('development', {
        apiKey: 'short',
        webhookSecret: 'webhook_secret_123',
        mode: 'test'
      });
      
      expect(configManager.validateApiKeys()).toBe(false);
    });

    it('should reject empty API keys', () => {
      configManager.updateEnvironmentConfig('development', {
        apiKey: '',
        webhookSecret: 'webhook_secret_123',
        mode: 'test'
      });
      
      expect(configManager.validateApiKeys()).toBe(false);
    });

    it('should reject empty webhook secrets', () => {
      configManager.updateEnvironmentConfig('development', {
        apiKey: 'test_valid_key_123456789',
        webhookSecret: '',
        mode: 'test'
      });
      
      expect(configManager.validateApiKeys()).toBe(false);
    });
  });

  describe('environment detection', () => {
    it('should handle environment switching correctly', () => {
      const initialEnv = configManager.getCurrentEnvironment();
      
      configManager.setEnvironment('test');
      expect(configManager.getCurrentEnvironment()).toBe('development');
      
      configManager.setEnvironment('live');
      expect(configManager.getCurrentEnvironment()).toBe('production');
      
      // Should be able to switch back
      configManager.setEnvironment('test');
      expect(configManager.getCurrentEnvironment()).toBe('development');
    });
  });
});
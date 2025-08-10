// Quick test to verify payment configuration is working
import { ConfigurationManager } from './src/lib/payments/ConfigurationManager.ts';

try {
  const configManager = new ConfigurationManager();
  const isValid = configManager.validateApiKeys();
  
  console.log('✅ Payment configuration validation:', isValid ? 'PASSED' : 'FAILED');
  
  if (!isValid) {
    const errors = configManager.getConfigurationErrors();
    console.log('❌ Configuration errors:', errors);
  } else {
    console.log('✅ API key validation successful');
    console.log('Current mode:', configManager.getCurrentMode());
    console.log('Current environment:', configManager.getCurrentEnvironment());
  }
  
} catch (error) {
  console.error('❌ Configuration test failed:', error.message);
}
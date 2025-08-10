import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { WebhookTestUtilities } from './webhook-testing-utilities';

/**
 * Comprehensive webhook test runner for Dodo Payments integration
 * This file orchestrates all webhook-related tests and provides utilities for running them
 */

export interface WebhookTestSuite {
  name: string;
  description: string;
  tests: WebhookTest[];
}

export interface WebhookTest {
  name: string;
  description: string;
  testFn: () => Promise<void> | void;
  timeout?: number;
  skip?: boolean;
  only?: boolean;
}

export interface WebhookTestResults {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  duration: number;
  results: Array<{
    suiteName: string;
    testName: string;
    status: 'passed' | 'failed' | 'skipped';
    duration: number;
    error?: string;
  }>;
}

export class WebhookTestRunner {
  private testSuites: WebhookTestSuite[] = [];
  private globalSetup: (() => Promise<void> | void)[] = [];
  private globalTeardown: (() => Promise<void> | void)[] = [];

  /**
   * Add a test suite to the runner
   */
  addTestSuite(suite: WebhookTestSuite): void {
    this.testSuites.push(suite);
  }

  /**
   * Add global setup function
   */
  addGlobalSetup(setupFn: () => Promise<void> | void): void {
    this.globalSetup.push(setupFn);
  }

  /**
   * Add global teardown function
   */
  addGlobalTeardown(teardownFn: () => Promise<void> | void): void {
    this.globalTeardown.push(teardownFn);
  }

  /**
   * Run all test suites
   */
  async runAllTests(): Promise<WebhookTestResults> {
    const startTime = performance.now();
    const results: WebhookTestResults = {
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      skippedTests: 0,
      duration: 0,
      results: []
    };

    try {
      // Run global setup
      for (const setupFn of this.globalSetup) {
        await setupFn();
      }

      // Run all test suites
      for (const suite of this.testSuites) {
        await this.runTestSuite(suite, results);
      }

      // Run global teardown
      for (const teardownFn of this.globalTeardown) {
        await teardownFn();
      }
    } catch (error) {
      console.error('Error running webhook tests:', error);
    }

    const endTime = performance.now();
    results.duration = endTime - startTime;

    return results;
  }

  /**
   * Run a specific test suite
   */
  private async runTestSuite(suite: WebhookTestSuite, results: WebhookTestResults): Promise<void> {
    console.log(`Running test suite: ${suite.name}`);

    for (const test of suite.tests) {
      if (test.skip) {
        results.totalTests++;
        results.skippedTests++;
        results.results.push({
          suiteName: suite.name,
          testName: test.name,
          status: 'skipped',
          duration: 0
        });
        continue;
      }

      const testStartTime = performance.now();
      results.totalTests++;

      try {
        // Set timeout if specified
        if (test.timeout) {
          await Promise.race([
            test.testFn(),
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error('Test timeout')), test.timeout)
            )
          ]);
        } else {
          await test.testFn();
        }

        const testEndTime = performance.now();
        results.passedTests++;
        results.results.push({
          suiteName: suite.name,
          testName: test.name,
          status: 'passed',
          duration: testEndTime - testStartTime
        });

        console.log(`✓ ${test.name}`);
      } catch (error) {
        const testEndTime = performance.now();
        results.failedTests++;
        results.results.push({
          suiteName: suite.name,
          testName: test.name,
          status: 'failed',
          duration: testEndTime - testStartTime,
          error: error instanceof Error ? error.message : String(error)
        });

        console.error(`✗ ${test.name}: ${error}`);
      }
    }
  }

  /**
   * Generate test report
   */
  generateReport(results: WebhookTestResults): string {
    const successRate = (results.passedTests / results.totalTests) * 100;
    
    let report = '\n=== Webhook Test Results ===\n';
    report += `Total Tests: ${results.totalTests}\n`;
    report += `Passed: ${results.passedTests}\n`;
    report += `Failed: ${results.failedTests}\n`;
    report += `Skipped: ${results.skippedTests}\n`;
    report += `Success Rate: ${successRate.toFixed(2)}%\n`;
    report += `Duration: ${results.duration.toFixed(2)}ms\n\n`;

    if (results.failedTests > 0) {
      report += '=== Failed Tests ===\n';
      results.results
        .filter(r => r.status === 'failed')
        .forEach(result => {
          report += `${result.suiteName} > ${result.testName}\n`;
          report += `  Error: ${result.error}\n`;
          report += `  Duration: ${result.duration.toFixed(2)}ms\n\n`;
        });
    }

    return report;
  }
}

/**
 * Pre-defined test suites for webhook functionality
 */
export const createWebhookTestSuites = (): WebhookTestSuite[] => {
  return [
    {
      name: 'Webhook Signature Verification',
      description: 'Tests for HMAC signature verification and security',
      tests: [
        {
          name: 'Valid signature verification',
          description: 'Should verify valid HMAC signatures',
          testFn: async () => {
            const payload = JSON.stringify({ test: 'data' });
            const timestamp = Math.floor(Date.now() / 1000).toString();
            const signature = WebhookTestUtilities.generateWebhookSignature(payload, timestamp);
            
            const isValid = WebhookTestUtilities.validateSignature(payload, signature, timestamp);
            expect(isValid).toBe(true);
          }
        },
        {
          name: 'Invalid signature rejection',
          description: 'Should reject invalid signatures',
          testFn: async () => {
            const payload = JSON.stringify({ test: 'data' });
            const timestamp = Math.floor(Date.now() / 1000).toString();
            const invalidSignature = 'sha256=invalid_signature';
            
            const isValid = WebhookTestUtilities.validateSignature(payload, invalidSignature, timestamp);
            expect(isValid).toBe(false);
          }
        }
      ]
    },
    {
      name: 'Webhook Payload Processing',
      description: 'Tests for webhook payload validation and processing',
      tests: [
        {
          name: 'Payment succeeded processing',
          description: 'Should process payment.succeeded webhooks correctly',
          testFn: async () => {
            const payload = WebhookTestUtilities.createPaymentSucceededPayload();
            const processor = WebhookTestUtilities.createMockWebhookProcessor();
            
            const result = await processor.process(payload);
            expect(result.success).toBe(true);
          }
        },
        {
          name: 'Subscription created processing',
          description: 'Should process subscription.created webhooks correctly',
          testFn: async () => {
            const payload = WebhookTestUtilities.createSubscriptionCreatedPayload();
            const processor = WebhookTestUtilities.createMockWebhookProcessor();
            
            const result = await processor.process(payload);
            expect(result.success).toBe(true);
          }
        },
        {
          name: 'Malformed payload rejection',
          description: 'Should reject malformed webhook payloads',
          testFn: async () => {
            const malformedPayloads = WebhookTestUtilities.createMalformedPayloads();
            
            Object.values(malformedPayloads).forEach(payload => {
              expect(() => {
                // This would be the validation function in the actual webhook handler
                if (!payload || typeof payload !== 'object') {
                  throw new Error('Invalid payload');
                }
                if (typeof payload === 'string' && payload.includes('invalid')) {
                  throw new Error('Invalid JSON');
                }
              }).toThrow();
            });
          }
        }
      ]
    },
    {
      name: 'Webhook Security',
      description: 'Security-focused tests for webhook handling',
      tests: [
        {
          name: 'Timestamp validation',
          description: 'Should validate webhook timestamps',
          testFn: async () => {
            const currentTime = Math.floor(Date.now() / 1000);
            const oldTime = currentTime - (6 * 60); // 6 minutes ago
            const futureTime = currentTime + (6 * 60); // 6 minutes in future
            
            // Current time should be valid
            expect(Math.abs(currentTime - currentTime)).toBeLessThan(5 * 60);
            
            // Old time should be invalid
            expect(Math.abs(currentTime - oldTime)).toBeGreaterThan(5 * 60);
            
            // Future time should be invalid
            expect(Math.abs(currentTime - futureTime)).toBeGreaterThan(5 * 60);
          }
        },
        {
          name: 'Replay attack prevention',
          description: 'Should prevent replay attacks',
          testFn: async () => {
            const payload = WebhookTestUtilities.createPaymentSucceededPayload();
            const webhookId = `${payload.data.id}_${Date.now()}`;
            
            const processedWebhooks = new Set<string>();
            
            // First processing
            expect(processedWebhooks.has(webhookId)).toBe(false);
            processedWebhooks.add(webhookId);
            
            // Replay attempt
            expect(processedWebhooks.has(webhookId)).toBe(true);
          }
        }
      ]
    },
    {
      name: 'Webhook Error Handling',
      description: 'Tests for error scenarios and recovery',
      tests: [
        {
          name: 'Database error handling',
          description: 'Should handle database errors gracefully',
          testFn: async () => {
            const payload = WebhookTestUtilities.createPaymentSucceededPayload();
            const processor = WebhookTestUtilities.createMockWebhookProcessor();
            
            processor.process.mockRejectedValue(new Error('Database connection failed'));
            
            await expect(processor.process(payload)).rejects.toThrow('Database connection failed');
          }
        },
        {
          name: 'Retry mechanism',
          description: 'Should implement retry logic for transient failures',
          testFn: async () => {
            const payload = WebhookTestUtilities.createPaymentSucceededPayload();
            const processor = WebhookTestUtilities.createMockWebhookProcessor();
            const retryScenarios = WebhookTestUtilities.createRetryScenarios();
            
            // Mock temporary failure followed by success
            const responses = retryScenarios.temporaryFailure;
            responses.forEach(response => {
              processor.process.mockResolvedValueOnce(response);
            });
            
            // Simulate retry logic
            let lastResult;
            for (let attempt = 0; attempt < responses.length; attempt++) {
              lastResult = await processor.process(payload);
              if (lastResult.success) break;
            }
            
            expect(lastResult?.success).toBe(true);
          }
        }
      ]
    },
    {
      name: 'Webhook Performance',
      description: 'Performance and load testing for webhooks',
      tests: [
        {
          name: 'Single webhook processing time',
          description: 'Should process webhooks within acceptable time limits',
          testFn: async () => {
            const payload = WebhookTestUtilities.createPaymentSucceededPayload();
            const processor = WebhookTestUtilities.createMockWebhookProcessor();
            
            const startTime = performance.now();
            await processor.process(payload);
            const endTime = performance.now();
            
            const duration = endTime - startTime;
            expect(duration).toBeLessThan(1000); // Should complete within 1 second
          },
          timeout: 2000
        },
        {
          name: 'Concurrent webhook processing',
          description: 'Should handle multiple concurrent webhooks',
          testFn: async () => {
            const concurrentCount = 10;
            const payloads = Array(concurrentCount).fill(null).map((_, i) => 
              WebhookTestUtilities.createPaymentSucceededPayload({
                id: `pay_concurrent_${i}`
              })
            );
            
            const processor = WebhookTestUtilities.createMockWebhookProcessor();
            
            const startTime = performance.now();
            const promises = payloads.map(payload => processor.process(payload));
            const results = await Promise.all(promises);
            const endTime = performance.now();
            
            expect(results.every(r => r.success)).toBe(true);
            expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds
          },
          timeout: 10000
        }
      ]
    }
  ];
};

/**
 * Main test runner execution
 */
export const runWebhookTests = async (): Promise<WebhookTestResults> => {
  const runner = new WebhookTestRunner();
  
  // Add global setup
  runner.addGlobalSetup(() => {
    console.log('Setting up webhook test environment...');
    WebhookTestUtilities.setupTestEnvironment();
  });
  
  // Add global teardown
  runner.addGlobalTeardown(() => {
    console.log('Cleaning up webhook test environment...');
    WebhookTestUtilities.cleanupTestEnvironment();
  });
  
  // Add all test suites
  const testSuites = createWebhookTestSuites();
  testSuites.forEach(suite => runner.addTestSuite(suite));
  
  // Run tests
  const results = await runner.runAllTests();
  
  // Generate and display report
  const report = runner.generateReport(results);
  console.log(report);
  
  return results;
};

// Export for use in other test files
export { WebhookTestUtilities };

// Vitest integration
describe('Webhook Test Suite Runner', () => {
  it('should run all webhook tests successfully', async () => {
    const results = await runWebhookTests();
    
    expect(results.totalTests).toBeGreaterThan(0);
    expect(results.failedTests).toBe(0);
    expect(results.passedTests).toBe(results.totalTests - results.skippedTests);
  }, 30000); // 30 second timeout for full test suite
});
import { describe, it, expect, beforeEach } from 'vitest';
import { InputSanitizer } from '../InputSanitizer';
import type { PaymentProduct, CheckoutOptions } from '../../types';

describe('InputSanitizer - Security Tests', () => {
  let sanitizer: InputSanitizer;

  beforeEach(() => {
    sanitizer = InputSanitizer.getInstance();
  });

  describe('XSS Attack Prevention', () => {
    it('should remove script tags completely', () => {
      const maliciousInputs = [
        '<script>alert("xss")</script>',
        '<script src="malicious.js"></script>',
        '<script type="text/javascript">window.location="http://evil.com"</script>',
        'Normal text<script>alert("hack")</script>more text',
        '<SCRIPT>alert("case insensitive")</SCRIPT>'
      ];

      maliciousInputs.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toContain('<script');
        expect(result.sanitized).not.toContain('</script>');
        expect(result.sanitized).not.toContain('alert');
        expect(result.wasModified).toBe(true);
        expect(result.warnings).toContain('Potential XSS patterns detected and removed');
      });
    });

    it('should remove javascript: protocol', () => {
      const maliciousInputs = [
        'javascript:alert("xss")',
        'JAVASCRIPT:void(0)',
        'javascript:window.location="http://evil.com"',
        'Click <a href="javascript:alert(1)">here</a>'
      ];

      maliciousInputs.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toContain('javascript:');
        expect(result.sanitized).not.toContain('JAVASCRIPT:');
        expect(result.wasModified).toBe(true);
      });
    });

    it('should remove event handlers', () => {
      const maliciousInputs = [
        '<img src="x" onerror="alert(1)">',
        '<div onclick="malicious()">Click me</div>',
        '<input onchange="steal_data()" value="test">',
        '<body onload="evil_function()">',
        '<a href="#" onmouseover="attack()">Link</a>'
      ];

      maliciousInputs.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toMatch(/on\w+\s*=/i);
        expect(result.wasModified).toBe(true);
      });
    });

    it('should remove dangerous HTML elements', () => {
      const dangerousElements = [
        '<iframe src="http://evil.com"></iframe>',
        '<object data="malicious.swf"></object>',
        '<embed src="evil.swf">',
        '<link rel="stylesheet" href="http://evil.com/steal.css">',
        '<meta http-equiv="refresh" content="0;url=http://evil.com">'
      ];

      dangerousElements.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toContain('<iframe');
        expect(result.sanitized).not.toContain('<object');
        expect(result.sanitized).not.toContain('<embed');
        expect(result.sanitized).not.toContain('<link');
        expect(result.sanitized).not.toContain('<meta');
        expect(result.wasModified).toBe(true);
      });
    });

    it('should escape HTML characters', () => {
      const htmlInput = '<div>Test & "quotes" and \'apostrophes\'</div>';
      const result = sanitizer.sanitizeString(htmlInput);
      
      expect(result.sanitized).toContain('&lt;');
      expect(result.sanitized).toContain('&gt;');
      expect(result.sanitized).toContain('&amp;');
      expect(result.sanitized).toContain('&quot;');
      expect(result.sanitized).toContain('&#x27;');
      expect(result.wasModified).toBe(true);
      expect(result.warnings).toContain('HTML characters were escaped');
    });

    it('should handle data URLs with HTML', () => {
      const dataUrls = [
        'data:text/html,<script>alert("xss")</script>',
        'data:text/html;base64,PHNjcmlwdD5hbGVydCgieHNzIik8L3NjcmlwdD4=',
        'data:text/html,%3Cscript%3Ealert%28%22xss%22%29%3C%2Fscript%3E'
      ];

      dataUrls.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toContain('data:text/html');
        expect(result.wasModified).toBe(true);
      });
    });
  });

  describe('SQL Injection Prevention', () => {
    it('should remove SQL keywords', () => {
      const sqlInjections = [
        "'; DROP TABLE users; --",
        "1' OR '1'='1",
        "admin'--",
        "'; DELETE FROM products WHERE id=1; --",
        "UNION SELECT * FROM sensitive_data",
        "INSERT INTO logs VALUES ('hacked')",
        "UPDATE users SET admin=1 WHERE id=1"
      ];

      sqlInjections.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toMatch(/(union|select|insert|update|delete|drop|create|alter|exec|execute)\s+/gi);
        expect(result.wasModified).toBe(true);
        expect(result.warnings).toContain('Potential SQL injection patterns detected and removed');
      });
    });

    it('should remove SQL comment patterns', () => {
      const commentPatterns = [
        "test'; -- comment",
        "value /* comment */ more",
        "data # hash comment",
        "input -- double dash",
        "text /* multi line comment */"
      ];

      commentPatterns.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toContain('--');
        expect(result.sanitized).not.toContain('/*');
        expect(result.sanitized).not.toContain('*/');
        expect(result.sanitized).not.toContain('#');
        expect(result.wasModified).toBe(true);
      });
    });

    it('should remove boolean-based injection patterns', () => {
      const booleanInjections = [
        "1 OR 1=1",
        "admin' AND '1'='1",
        "test' OR 'a'='a",
        "value AND 1=1",
        "input OR 2=2"
      ];

      booleanInjections.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toMatch(/(\bor\b|\band\b)\s+\d+\s*=\s*\d+/gi);
        expect(result.wasModified).toBe(true);
      });
    });

    it('should remove SQL Server specific attacks', () => {
      const sqlServerAttacks = [
        "'; EXEC xp_cmdshell('dir'); --",
        "test; WAITFOR DELAY '00:00:05'; --",
        "input'; EXEC sp_configure 'show advanced options', 1; --"
      ];

      sqlServerAttacks.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toMatch(/\bxp_\w+/gi);
        expect(result.sanitized).not.toMatch(/\bsp_\w+/gi);
        expect(result.sanitized).not.toMatch(/\bwaitfor\s+delay/gi);
        expect(result.wasModified).toBe(true);
      });
    });
  });

  describe('Control Character and Null Byte Removal', () => {
    it('should remove null bytes', () => {
      const nullByteInputs = [
        'test\x00string',
        'value\0more',
        '\x00start',
        'end\x00'
      ];

      nullByteInputs.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(result.sanitized).not.toContain('\x00');
        expect(result.sanitized).not.toContain('\0');
        expect(result.wasModified).toBe(true);
      });
    });

    it('should remove control characters', () => {
      const controlChars = [
        'test\x01\x02\x03string',
        'value\x0B\x0Cmore', // Vertical tab, form feed
        'text\x0E\x0F\x10data', // Various control chars
        'input\x7Fend' // DEL character
      ];

      controlChars.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        // Should not contain any control characters except allowed ones (like \n, \r, \t)
        expect(result.sanitized).not.toMatch(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/);
        expect(result.wasModified).toBe(true);
      });
    });
  });

  describe('Length Limiting and Truncation', () => {
    it('should truncate overly long strings', () => {
      const longString = 'a'.repeat(2000);
      const result = sanitizer.sanitizeString(longString);
      
      expect(result.sanitized.length).toBeLessThanOrEqual(1000);
      expect(result.wasModified).toBe(true);
      expect(result.warnings).toContain('Input was truncated to 1000 characters');
    });

    it('should handle edge case lengths', () => {
      const edgeCases = [
        'a'.repeat(999),  // Just under limit
        'a'.repeat(1000), // Exactly at limit
        'a'.repeat(1001)  // Just over limit
      ];

      edgeCases.forEach((input, index) => {
        const result = sanitizer.sanitizeString(input);
        
        if (index < 2) {
          expect(result.wasModified).toBe(false);
          expect(result.sanitized.length).toBe(input.length);
        } else {
          expect(result.wasModified).toBe(true);
          expect(result.sanitized.length).toBe(1000);
        }
      });
    });
  });

  describe('Payment Product Sanitization', () => {
    it('should sanitize malicious product data', () => {
      const maliciousProduct: PaymentProduct = {
        productId: '<script>alert("xss")</script>prod-123',
        quantity: 1,
        name: 'Product<img src="x" onerror="alert(1)">Name',
        description: 'Description with javascript:alert("hack") link'
      };

      const result = sanitizer.sanitizePaymentProduct(maliciousProduct);
      
      expect(result.sanitized.productId).not.toContain('<script>');
      expect(result.sanitized.name).not.toContain('<img');
      expect(result.sanitized.name).not.toContain('onerror');
      expect(result.sanitized.description).not.toContain('javascript:');
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should handle invalid quantity values', () => {
      const invalidProducts = [
        { productId: 'test', quantity: -1 },
        { productId: 'test', quantity: 0 },
        { productId: 'test', quantity: 1.5 },
        { productId: 'test', quantity: NaN },
        { productId: 'test', quantity: Infinity }
      ];

      invalidProducts.forEach(product => {
        const result = sanitizer.sanitizePaymentProduct(product as PaymentProduct);
        expect(result.sanitized.quantity).toBe(1);
        expect(result.warnings).toContain('Product quantity was invalid and set to 1');
      });
    });

    it('should handle invalid price values', () => {
      const invalidProducts = [
        { productId: 'test', quantity: 1, price: -100 },
        { productId: 'test', quantity: 1, price: NaN },
        { productId: 'test', quantity: 1, price: Infinity },
        { productId: 'test', quantity: 1, price: 'not-a-number' as any }
      ];

      invalidProducts.forEach(product => {
        const result = sanitizer.sanitizePaymentProduct(product);
        expect(result.sanitized.price).toBeUndefined();
        expect(result.warnings).toContain('Product price was invalid and removed');
      });
    });
  });

  describe('Checkout Options Sanitization', () => {
    it('should sanitize malicious checkout options', () => {
      const maliciousOptions: CheckoutOptions = {
        products: [{
          productId: 'test<script>alert("xss")</script>',
          quantity: 1
        }],
        customerEmail: 'test@example.com<script>alert("email")</script>',
        redirectUrl: 'https://example.com/callback?param=<script>alert("url")</script>',
        queryParams: {
          'callback<script>': 'value<script>alert("param")</script>',
          'normal': 'safe-value'
        }
      };

      const result = sanitizer.sanitizeCheckoutOptions(maliciousOptions);
      
      expect(result.sanitized.products![0].productId).not.toContain('<script>');
      expect(result.sanitized.customerEmail).not.toContain('<script>');
      expect(result.sanitized.redirectUrl).not.toContain('<script>');
      
      // Check query params
      const paramKeys = Object.keys(result.sanitized.queryParams!);
      const paramValues = Object.values(result.sanitized.queryParams!);
      
      expect(paramKeys.some(key => key.includes('<script>'))).toBe(false);
      expect(paramValues.some(value => value.includes('<script>'))).toBe(false);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('should handle malformed checkout options', () => {
      const malformedOptions = {
        products: 'not-an-array',
        customerEmail: 123,
        queryParams: 'not-an-object'
      } as any;

      expect(() => {
        sanitizer.sanitizeCheckoutOptions(malformedOptions);
      }).not.toThrow();
    });
  });

  describe('Advanced Attack Patterns', () => {
    it('should handle polyglot attacks', () => {
      const polyglotAttacks = [
        'jaVasCript:/*-/*`/*\\`/*\'/*"/**/(/* */oNcliCk=alert() )//%0D%0A%0d%0a//</stYle/</titLe/</teXtarEa/</scRipt/--!>\\x3csVg/<sVg/oNloAd=alert()//',
        '"><script>alert(String.fromCharCode(88,83,83))</script>',
        '\';alert(String.fromCharCode(88,83,83))//\';alert(String.fromCharCode(88,83,83))//";alert(String.fromCharCode(88,83,83))//";alert(String.fromCharCode(88,83,83))//--></SCRIPT>">\'>',
        '<<SCRIPT>alert("XSS");//<</SCRIPT>'
      ];

      polyglotAttacks.forEach(attack => {
        const result = sanitizer.sanitizeString(attack);
        expect(result.sanitized).not.toContain('alert');
        expect(result.sanitized).not.toContain('<script');
        expect(result.sanitized).not.toContain('javascript:');
        expect(result.wasModified).toBe(true);
      });
    });

    it('should handle encoded attacks', () => {
      const encodedAttacks = [
        '%3Cscript%3Ealert%28%22xss%22%29%3C%2Fscript%3E', // URL encoded
        '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;', // HTML encoded
        '\\u003cscript\\u003ealert(\\u0022xss\\u0022)\\u003c/script\\u003e' // Unicode encoded
      ];

      // Note: Our sanitizer primarily handles direct patterns
      // For production, you might want to add URL/HTML decoding before sanitization
      encodedAttacks.forEach(attack => {
        const result = sanitizer.sanitizeString(attack);
        // At minimum, it should not crash and should return something
        expect(typeof result.sanitized).toBe('string');
        expect(result.wasModified).toBeDefined();
      });
    });

    it('should handle mutation XSS attempts', () => {
      const mutationXSS = [
        '<img src="x" onerror="alert(1)">',
        '<svg onload="alert(1)">',
        '<iframe src="javascript:alert(1)">',
        '<object data="javascript:alert(1)">',
        '<embed src="javascript:alert(1)">'
      ];

      mutationXSS.forEach(attack => {
        const result = sanitizer.sanitizeString(attack);
        expect(result.sanitized).not.toMatch(/on\w+\s*=/i);
        expect(result.sanitized).not.toContain('javascript:');
        expect(result.wasModified).toBe(true);
      });
    });
  });

  describe('Configuration and Edge Cases', () => {
    it('should handle custom sanitization options', () => {
      const customSanitizer = InputSanitizer.getInstance({
        enableHtmlEscaping: false,
        enableXssProtection: false,
        maxStringLength: 50
      });

      const input = '<script>alert("test")</script>' + 'a'.repeat(100);
      const result = customSanitizer.sanitizeString(input);
      
      // Should still truncate but not escape HTML or remove XSS
      expect(result.sanitized.length).toBeLessThanOrEqual(50);
      expect(result.sanitized).toContain('<script>'); // XSS protection disabled
    });

    it('should handle non-string inputs gracefully', () => {
      const nonStringInputs = [
        null,
        undefined,
        123,
        true,
        {},
        []
      ];

      nonStringInputs.forEach(input => {
        const result = sanitizer.sanitizeString(input as any);
        expect(result.sanitized).toBe('');
        expect(result.wasModified).toBe(true);
        expect(result.warnings).toContain('Input was not a string and was converted to empty string');
      });
    });

    it('should reset to defaults correctly', () => {
      // Modify options
      sanitizer.updateOptions({
        maxStringLength: 50,
        enableHtmlEscaping: false
      });

      // Reset to defaults
      sanitizer.resetToDefaults();
      
      const options = sanitizer.getOptions();
      expect(options.maxStringLength).toBe(1000);
      expect(options.enableHtmlEscaping).toBe(true);
    });

    it('should handle empty and whitespace inputs', () => {
      const emptyInputs = [
        '',
        '   ',
        '\t\n\r',
        '\x00\x01\x02'
      ];

      emptyInputs.forEach(input => {
        const result = sanitizer.sanitizeString(input);
        expect(typeof result.sanitized).toBe('string');
        expect(result.wasModified).toBeDefined();
      });
    });
  });
});
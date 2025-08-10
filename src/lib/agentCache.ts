/**
 * Caching layer for agent image processing
 */

import { AgentRequest, AgentResponse } from '@/types/agent';

/**
 * Cache entry interface
 */
interface CacheEntry {
  key: string;
  request: AgentRequest;
  response: AgentResponse;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
  size: number; // Estimated size in bytes
}

/**
 * Cache configuration
 */
interface CacheConfig {
  maxEntries: number;
  maxSizeBytes: number;
  ttlMs: number; // Time to live in milliseconds
  cleanupIntervalMs: number;
}

/**
 * Default cache configuration
 */
const DEFAULT_CACHE_CONFIG: CacheConfig = {
  maxEntries: 100,
  maxSizeBytes: 50 * 1024 * 1024, // 50MB
  ttlMs: 24 * 60 * 60 * 1000, // 24 hours
  cleanupIntervalMs: 60 * 60 * 1000 // 1 hour
};

/**
 * Cache statistics
 */
export interface CacheStats {
  entries: number;
  totalSize: number;
  hitRate: number;
  hits: number;
  misses: number;
  evictions: number;
}

/**
 * Agent cache implementation with LRU eviction and size limits
 */
export class AgentCache {
  private cache = new Map<string, CacheEntry>();
  private config: CacheConfig;
  private stats = {
    hits: 0,
    misses: 0,
    evictions: 0
  };
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = { ...DEFAULT_CACHE_CONFIG, ...config };
    this.startCleanupTimer();
  }

  /**
   * Generate cache key from request
   */
  private generateCacheKey(request: AgentRequest): string {
    // Create a hash-like key from request parameters
    const keyData = {
      imageUrl: request.imageUrl,
      prompt: request.prompt.trim().toLowerCase(),
      mode: request.mode
    };
    
    // Simple hash function for cache key
    const keyString = JSON.stringify(keyData);
    let hash = 0;
    
    for (let i = 0; i < keyString.length; i++) {
      const char = keyString.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return `agent_${Math.abs(hash).toString(36)}`;
  }

  /**
   * Estimate size of cache entry in bytes
   */
  private estimateEntrySize(request: AgentRequest, response: AgentResponse): number {
    const requestSize = JSON.stringify(request).length * 2; // UTF-16
    const responseSize = JSON.stringify(response).length * 2;
    
    // Add estimated size of base64 image data
    let imageDataSize = 0;
    if (response.editedImageUrl?.startsWith('data:')) {
      // Rough estimate: base64 is ~1.33x original size
      imageDataSize = response.editedImageUrl.length * 0.75;
    }
    
    return requestSize + responseSize + imageDataSize;
  }

  /**
   * Get cached response if available
   */
  public get(request: AgentRequest): AgentResponse | null {
    const key = this.generateCacheKey(request);
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.stats.misses++;
      return null;
    }
    
    // Check if entry is expired
    if (Date.now() - entry.timestamp > this.config.ttlMs) {
      this.cache.delete(key);
      this.stats.misses++;
      return null;
    }
    
    // Update access statistics
    entry.accessCount++;
    entry.lastAccessed = Date.now();
    
    // Move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, entry);
    
    this.stats.hits++;
    return { ...entry.response }; // Return a copy
  }

  /**
   * Store response in cache
   */
  public set(request: AgentRequest, response: AgentResponse): void {
    // Don't cache failed responses
    if (!response.success) {
      return;
    }

    const key = this.generateCacheKey(request);
    const size = this.estimateEntrySize(request, response);
    const now = Date.now();
    
    const entry: CacheEntry = {
      key,
      request: { ...request },
      response: { ...response },
      timestamp: now,
      accessCount: 1,
      lastAccessed: now,
      size
    };

    // Remove existing entry if present
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // Ensure we have space
    this.ensureSpace(size);
    
    // Add new entry
    this.cache.set(key, entry);
  }

  /**
   * Ensure cache has space for new entry
   */
  private ensureSpace(newEntrySize: number): void {
    const currentSize = this.getCurrentSize();
    const maxSize = this.config.maxSizeBytes;
    const maxEntries = this.config.maxEntries;
    
    // Check size limit
    while (currentSize + newEntrySize > maxSize && this.cache.size > 0) {
      this.evictLeastRecentlyUsed();
    }
    
    // Check entry count limit
    while (this.cache.size >= maxEntries) {
      this.evictLeastRecentlyUsed();
    }
  }

  /**
   * Evict least recently used entry
   */
  private evictLeastRecentlyUsed(): void {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();
    
    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }
    
    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.stats.evictions++;
    }
  }

  /**
   * Get current cache size in bytes
   */
  private getCurrentSize(): number {
    let totalSize = 0;
    for (const entry of this.cache.values()) {
      totalSize += entry.size;
    }
    return totalSize;
  }

  /**
   * Clean up expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];
    
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.config.ttlMs) {
        expiredKeys.push(key);
      }
    }
    
    for (const key of expiredKeys) {
      this.cache.delete(key);
    }
  }

  /**
   * Start automatic cleanup timer
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupIntervalMs);
  }

  /**
   * Get cache statistics
   */
  public getStats(): CacheStats {
    const totalRequests = this.stats.hits + this.stats.misses;
    const hitRate = totalRequests > 0 ? this.stats.hits / totalRequests : 0;
    
    return {
      entries: this.cache.size,
      totalSize: this.getCurrentSize(),
      hitRate: Math.round(hitRate * 100) / 100,
      hits: this.stats.hits,
      misses: this.stats.misses,
      evictions: this.stats.evictions
    };
  }

  /**
   * Clear all cache entries
   */
  public clear(): void {
    this.cache.clear();
    this.stats = { hits: 0, misses: 0, evictions: 0 };
  }

  /**
   * Get cache entries for debugging
   */
  public getEntries(): CacheEntry[] {
    return Array.from(this.cache.values());
  }

  /**
   * Preload cache with common requests
   */
  public async preload(commonRequests: Array<{ request: AgentRequest; response: AgentResponse }>): Promise<void> {
    for (const { request, response } of commonRequests) {
      this.set(request, response);
    }
  }

  /**
   * Export cache data for persistence
   */
  public export(): string {
    const exportData = {
      entries: Array.from(this.cache.entries()),
      stats: this.stats,
      timestamp: Date.now()
    };
    
    return JSON.stringify(exportData);
  }

  /**
   * Import cache data from persistence
   */
  public import(data: string): void {
    try {
      const importData = JSON.parse(data);
      
      // Validate import data age (don't import old data)
      const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
      if (Date.now() - importData.timestamp > maxAge) {
        return;
      }
      
      // Import entries
      this.cache.clear();
      for (const [key, entry] of importData.entries) {
        // Check if entry is still valid
        if (Date.now() - entry.timestamp <= this.config.ttlMs) {
          this.cache.set(key, entry);
        }
      }
      
      // Import stats
      this.stats = importData.stats || { hits: 0, misses: 0, evictions: 0 };
    } catch (error) {
      console.warn('Failed to import cache data:', error);
    }
  }

  /**
   * Destroy cache and cleanup
   */
  public destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.cache.clear();
  }
}

/**
 * Global cache instance
 */
export const globalAgentCache = new AgentCache();

/**
 * Initialize cache with persistence
 */
export function initializeCache(): void {
  // Try to load cache from localStorage
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const cachedData = localStorage.getItem('agent_cache');
      if (cachedData) {
        globalAgentCache.import(cachedData);
      }
    } catch (error) {
      console.warn('Failed to load cache from localStorage:', error);
    }
    
    // Save cache periodically
    setInterval(() => {
      try {
        const exportData = globalAgentCache.export();
        localStorage.setItem('agent_cache', exportData);
      } catch (error) {
        console.warn('Failed to save cache to localStorage:', error);
      }
    }, 5 * 60 * 1000); // Save every 5 minutes
  }
}

/**
 * Cache-aware request wrapper
 */
export async function withCache<T>(
  request: AgentRequest,
  operation: () => Promise<AgentResponse>
): Promise<AgentResponse> {
  // Try to get from cache first
  const cached = globalAgentCache.get(request);
  if (cached) {
    return cached;
  }
  
  // Execute operation and cache result
  const result = await operation();
  globalAgentCache.set(request, result);
  
  return result;
}
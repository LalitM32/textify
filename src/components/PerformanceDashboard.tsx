/**
 * Performance monitoring dashboard for agent operations
 */

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Activity, 
  Zap, 
  Database, 
  Clock, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle,
  RefreshCw
} from 'lucide-react';
import AgentService from '@/lib/agentService';

interface PerformanceStats {
  cache: {
    entries: number;
    totalSize: number;
    hitRate: number;
    hits: number;
    misses: number;
  };
  queue: {
    queueLength: number;
    activeRequests: number;
    averageWaitTime: number;
    totalRequests: number;
    completedRequests: number;
  };
  service: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    averageProcessingTime: number;
  };
  rateLimiter: {
    currentCount: number;
    maxRequests: number;
    timeUntilReset: number;
  };
}

export const PerformanceDashboard: React.FC = () => {
  const [stats, setStats] = useState<PerformanceStats | null>(null);
  const [insights, setInsights] = useState<{
    recommendations: string[];
    optimizations: string[];
    warnings: string[];
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchStats = async () => {
    try {
      const serviceStatus = AgentService.getServiceStatus();
      const performanceInsights = AgentService.getPerformanceInsights();
      
      setStats({
        cache: serviceStatus.cacheStats,
        queue: serviceStatus.queueStats,
        service: serviceStatus.metrics,
        rateLimiter: serviceStatus.rateLimiterStatus
      });
      
      setInsights(performanceInsights);
    } catch (error) {
      console.error('Failed to fetch performance stats:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    
    let interval: NodeJS.Timeout;
    if (autoRefresh) {
      interval = setInterval(fetchStats, 5000); // Refresh every 5 seconds
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [autoRefresh]);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatTime = (ms: number): string => {
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${Math.round(ms / 1000)}s`;
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardContent className="flex items-center justify-center p-8">
          <RefreshCw className="h-6 w-6 animate-spin mr-2" />
          Loading performance data...
        </CardContent>
      </Card>
    );
  }

  if (!stats) {
    return (
      <Card className="w-full">
        <CardContent className="flex items-center justify-center p-8">
          <AlertTriangle className="h-6 w-6 text-yellow-500 mr-2" />
          Failed to load performance data
        </CardContent>
      </Card>
    );
  }

  const successRate = stats.service.totalRequests > 0 
    ? (stats.service.successfulRequests / stats.service.totalRequests) * 100 
    : 0;

  const rateLimitUsage = (stats.rateLimiter.currentCount / stats.rateLimiter.maxRequests) * 100;

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Performance Dashboard</h2>
          <p className="text-muted-foreground">Monitor agent processing performance and optimization metrics</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <Activity className={`h-4 w-4 mr-2 ${autoRefresh ? 'animate-pulse' : ''}`} />
            {autoRefresh ? 'Auto Refresh On' : 'Auto Refresh Off'}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchStats}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cache Hit Rate</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(stats.cache.hitRate * 100)}%</div>
            <Progress value={stats.cache.hitRate * 100} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {stats.cache.hits} hits, {stats.cache.misses} misses
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(successRate)}%</div>
            <Progress value={successRate} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {stats.service.successfulRequests} / {stats.service.totalRequests} requests
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Processing Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatTime(stats.service.averageProcessingTime)}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Queue wait: {formatTime(stats.queue.averageWaitTime)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rate Limit Usage</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(rateLimitUsage)}%</div>
            <Progress value={rateLimitUsage} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {stats.rateLimiter.currentCount} / {stats.rateLimiter.maxRequests} requests
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Metrics */}
      <Tabs defaultValue="cache" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="cache">Cache</TabsTrigger>
          <TabsTrigger value="queue">Queue</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
          <TabsTrigger value="actions">Actions</TabsTrigger>
        </TabsList>

        <TabsContent value="cache" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Cache Performance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium">Cache Entries</p>
                  <p className="text-2xl font-bold">{stats.cache.entries}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Cache Size</p>
                  <p className="text-2xl font-bold">{formatBytes(stats.cache.totalSize)}</p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm">Hit Rate</span>
                  <span className="text-sm font-medium">{Math.round(stats.cache.hitRate * 100)}%</span>
                </div>
                <Progress value={stats.cache.hitRate * 100} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="queue" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Queue Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium">Queue Length</p>
                  <p className="text-2xl font-bold">{stats.queue.queueLength}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Active Requests</p>
                  <p className="text-2xl font-bold">{stats.queue.activeRequests}</p>
                </div>
              </div>
              <div>
                <p className="text-sm font-medium">Average Wait Time</p>
                <p className="text-lg font-semibold">{formatTime(stats.queue.averageWaitTime)}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="insights" className="space-y-4">
          {insights && (
            <>
              {insights.warnings.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-yellow-500" />
                      Warnings
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {insights.warnings.map((warning, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <Badge variant="destructive" className="mt-0.5">!</Badge>
                          <p className="text-sm">{warning}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {insights.recommendations.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-blue-500" />
                      Recommendations
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {insights.recommendations.map((rec, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <Badge variant="secondary" className="mt-0.5">💡</Badge>
                          <p className="text-sm">{rec}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {insights.optimizations.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-500" />
                      Optimizations
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {insights.optimizations.map((opt, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <Badge variant="default" className="mt-0.5">✓</Badge>
                          <p className="text-sm">{opt}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="actions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    AgentService.clearPerformanceState();
                    fetchStats();
                  }}
                  className="w-full"
                >
                  Clear Cache & Reset
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    // Export performance data
                    const data = JSON.stringify(stats, null, 2);
                    const blob = new Blob([data], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `performance-stats-${new Date().toISOString()}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="w-full"
                >
                  Export Data
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default PerformanceDashboard;
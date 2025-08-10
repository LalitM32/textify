/**
 * Status indicator component for agent mode
 */

import React, { useState, useEffect } from 'react';
import { 
  Wifi, 
  WifiOff, 
  Activity, 
  AlertCircle, 
  CheckCircle, 
  Clock, 
  Zap,
  TrendingUp
} from 'lucide-react';
import { AgentService } from '@/lib/agentService';
import { ProcessingStatus } from '@/types/agent';
import { globalRetryQueue, globalCircuitBreaker } from '@/lib/retryMechanism';

interface AgentStatusIndicatorProps {
  processingStatus?: ProcessingStatus;
  className?: string;
  showDetails?: boolean;
}

/**
 * Real-time status indicator for agent operations
 */
export const AgentStatusIndicator: React.FC<AgentStatusIndicatorProps> = ({
  processingStatus = ProcessingStatus.IDLE,
  className = '',
  showDetails = false
}) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [serviceHealth, setServiceHealth] = useState<boolean | null>(null);
  const [queueLength, setQueueLength] = useState(0);
  const [circuitBreakerState, setCircuitBreakerState] = useState('closed');
  const [metrics, setMetrics] = useState({
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    averageProcessingTime: 0
  });

  // Monitor network status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Monitor service health and metrics
  useEffect(() => {
    const checkServiceHealth = async () => {
      try {
        const agentService = AgentService.getInstance();
        const healthy = await agentService.healthCheck();
        setServiceHealth(healthy);

        const status = agentService.getServiceStatus();
        setMetrics(status.metrics);
        setQueueLength(status.queueLength);
        setCircuitBreakerState(status.circuitBreakerState);
      } catch (error) {
        setServiceHealth(false);
      }
    };

    // Initial check
    checkServiceHealth();

    // Periodic health checks
    const interval = setInterval(checkServiceHealth, 30000); // Every 30 seconds

    return () => clearInterval(interval);
  }, []);

  // Get status color and icon based on current state
  const getStatusInfo = () => {
    if (!isOnline) {
      return {
        color: 'text-red-400',
        bgColor: 'bg-red-500/20',
        icon: WifiOff,
        label: 'Offline',
        description: 'No internet connection'
      };
    }

    if (serviceHealth === false) {
      return {
        color: 'text-orange-400',
        bgColor: 'bg-orange-500/20',
        icon: AlertCircle,
        label: 'Service Issues',
        description: 'AI service may be unavailable'
      };
    }

    if (circuitBreakerState === 'open') {
      return {
        color: 'text-red-400',
        bgColor: 'bg-red-500/20',
        icon: AlertCircle,
        label: 'Service Disabled',
        description: 'Too many failures detected'
      };
    }

    if (processingStatus === ProcessingStatus.PROCESSING) {
      return {
        color: 'text-blue-400',
        bgColor: 'bg-blue-500/20',
        icon: Activity,
        label: 'Processing',
        description: 'AI is working on your image'
      };
    }

    if (processingStatus === ProcessingStatus.UPLOADING) {
      return {
        color: 'text-yellow-400',
        bgColor: 'bg-yellow-500/20',
        icon: Clock,
        label: 'Uploading',
        description: 'Preparing your image'
      };
    }

    if (queueLength > 0) {
      return {
        color: 'text-yellow-400',
        bgColor: 'bg-yellow-500/20',
        icon: Clock,
        label: 'Queued',
        description: `${queueLength} requests in queue`
      };
    }

    return {
      color: 'text-green-400',
      bgColor: 'bg-green-500/20',
      icon: CheckCircle,
      label: 'Ready',
      description: 'All systems operational'
    };
  };

  const statusInfo = getStatusInfo();
  const StatusIcon = statusInfo.icon;

  // Calculate success rate
  const successRate = metrics.totalRequests > 0 
    ? Math.round((metrics.successfulRequests / metrics.totalRequests) * 100)
    : 100;

  if (!showDetails) {
    // Compact indicator
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div className={`w-2 h-2 rounded-full ${statusInfo.bgColor} ${statusInfo.color}`}>
          <div className={`w-full h-full rounded-full ${statusInfo.color.replace('text-', 'bg-')} animate-pulse`} />
        </div>
        <span className={`text-xs ${statusInfo.color}`}>
          {statusInfo.label}
        </span>
      </div>
    );
  }

  // Detailed status panel
  return (
    <div className={`bg-[#242626] border border-[#2A2D2D] rounded-lg p-3 ${className}`}>
      {/* Main Status */}
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-8 h-8 rounded-full ${statusInfo.bgColor} flex items-center justify-center`}>
          <StatusIcon size={16} className={statusInfo.color} />
        </div>
        <div className="flex-1">
          <div className={`text-sm font-medium ${statusInfo.color}`}>
            {statusInfo.label}
          </div>
          <div className="text-xs text-[#B4BCD0]">
            {statusInfo.description}
          </div>
        </div>
      </div>

      {/* Metrics */}
      {metrics.totalRequests > 0 && (
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="flex items-center gap-2">
            <TrendingUp size={12} className="text-[#20B2AA]" />
            <span className="text-[#B4BCD0]">Success Rate</span>
            <span className={`font-medium ${successRate >= 90 ? 'text-green-400' : successRate >= 70 ? 'text-yellow-400' : 'text-red-400'}`}>
              {successRate}%
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            <Zap size={12} className="text-[#20B2AA]" />
            <span className="text-[#B4BCD0]">Avg Time</span>
            <span className="text-white font-medium">
              {Math.round(metrics.averageProcessingTime / 1000)}s
            </span>
          </div>
        </div>
      )}

      {/* Queue Status */}
      {queueLength > 0 && (
        <div className="mt-2 pt-2 border-t border-[#2A2D2D]">
          <div className="flex items-center gap-2 text-xs">
            <Clock size={12} className="text-yellow-400" />
            <span className="text-[#B4BCD0]">Queue:</span>
            <span className="text-yellow-400 font-medium">
              {queueLength} pending
            </span>
          </div>
        </div>
      )}

      {/* Circuit Breaker Warning */}
      {circuitBreakerState !== 'closed' && (
        <div className="mt-2 pt-2 border-t border-[#2A2D2D]">
          <div className="flex items-center gap-2 text-xs">
            <AlertCircle size={12} className="text-red-400" />
            <span className="text-red-400 font-medium">
              Circuit breaker {circuitBreakerState}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Simple connection status indicator
 */
export const ConnectionStatus: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {isOnline ? (
        <>
          <Wifi size={14} className="text-green-400" />
          <span className="text-xs text-green-400">Online</span>
        </>
      ) : (
        <>
          <WifiOff size={14} className="text-red-400" />
          <span className="text-xs text-red-400">Offline</span>
        </>
      )}
    </div>
  );
};

export default AgentStatusIndicator;
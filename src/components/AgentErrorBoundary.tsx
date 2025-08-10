/**
 * Error boundary specifically for agent mode operations
 */

import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { AgentError, AgentErrorType } from '@/types/agent';
import { showErrorToast, logError, createAgentError } from '@/lib/errorHandler';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  retryCount: number;
}

/**
 * Enhanced error boundary for agent mode with retry capabilities
 */
export class AgentErrorBoundary extends Component<Props, State> {
  private maxRetries = 3;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: 0
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({
      error,
      errorInfo
    });

    // Log error for debugging
    const agentError = createAgentError(
      AgentErrorType.PROCESSING_ERROR,
      error,
      'React error boundary caught error'
    );

    logError(agentError, {
      componentStack: errorInfo.componentStack,
      errorBoundary: 'AgentErrorBoundary',
      retryCount: this.state.retryCount
    });

    // Call parent error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // Show error toast with retry option if retries available
    if (this.state.retryCount < this.maxRetries) {
      showErrorToast(agentError, () => this.handleRetry());
    } else {
      showErrorToast(agentError);
    }
  }

  handleRetry = () => {
    if (this.state.retryCount < this.maxRetries) {
      this.setState(prevState => ({
        hasError: false,
        error: null,
        errorInfo: null,
        retryCount: prevState.retryCount + 1
      }));
    }
  };

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: 0
    });

    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      // Show custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default error UI
      return (
        <div className="flex flex-col items-center justify-center h-full p-6 bg-[#1F2121] text-white">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 mx-auto mb-4 bg-red-500/20 rounded-full flex items-center justify-center">
              <AlertTriangle size={32} className="text-red-400" />
            </div>
            
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-[#B4BCD0] mb-6 text-sm leading-relaxed">
              {this.state.error?.message || 'An unexpected error occurred in agent mode.'}
            </p>

            <div className="space-y-3">
              {this.state.retryCount < this.maxRetries && (
                <button
                  onClick={this.handleRetry}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#20B2AA] hover:bg-[#20B2AA]/80 text-white rounded-lg transition-colors"
                >
                  <RefreshCw size={16} />
                  Try Again ({this.maxRetries - this.state.retryCount} attempts left)
                </button>
              )}
              
              <button
                onClick={this.handleReset}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#2A2D2D] hover:bg-[#3A3D3D] text-white rounded-lg transition-colors"
              >
                <Home size={16} />
                Reset Agent Mode
              </button>
            </div>

            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details className="mt-6 text-left">
                <summary className="cursor-pointer text-sm text-[#B4BCD0] hover:text-white">
                  Error Details (Development)
                </summary>
                <div className="mt-2 p-3 bg-[#2A2D2D] rounded text-xs font-mono text-red-400 overflow-auto max-h-32">
                  <div className="mb-2">
                    <strong>Error:</strong> {this.state.error.message}
                  </div>
                  <div className="mb-2">
                    <strong>Stack:</strong>
                    <pre className="whitespace-pre-wrap text-xs">
                      {this.state.error.stack}
                    </pre>
                  </div>
                  {this.state.errorInfo && (
                    <div>
                      <strong>Component Stack:</strong>
                      <pre className="whitespace-pre-wrap text-xs">
                        {this.state.errorInfo.componentStack}
                      </pre>
                    </div>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Hook to use error boundary programmatically
 */
export function useErrorHandler() {
  return (error: Error, errorInfo?: any) => {
    // Create agent error
    const agentError = createAgentError(
      AgentErrorType.PROCESSING_ERROR,
      error,
      'Manual error handling'
    );

    // Log error
    logError(agentError, errorInfo);

    // Show error toast
    showErrorToast(agentError);

    // Re-throw to trigger error boundary if needed
    throw error;
  };
}

/**
 * Higher-order component to wrap components with error boundary
 */
export function withAgentErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  errorBoundaryProps?: Omit<Props, 'children'>
) {
  const WrappedComponent = (props: P) => (
    <AgentErrorBoundary {...errorBoundaryProps}>
      <Component {...props} />
    </AgentErrorBoundary>
  );

  WrappedComponent.displayName = `withAgentErrorBoundary(${Component.displayName || Component.name})`;
  
  return WrappedComponent;
}

export default AgentErrorBoundary;
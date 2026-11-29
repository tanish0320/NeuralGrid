import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackScreen?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('NOC Uncaught Render Exception caught by ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.fallbackScreen) {
      this.props.fallbackScreen();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[420px] p-8 bg-white border border-slate-200 rounded-xl shadow-card space-y-5 text-center max-w-xl mx-auto my-8">
          <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">View interrupted</h2>
            <p className="text-xs text-slate-500 max-w-md leading-relaxed">
              A runtime data format discrepancy occurred while rendering this view. The console shell remains active.
            </p>
          </div>
          {this.state.error && (
            <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg text-[11px] font-mono text-red-700 max-w-lg w-full text-left overflow-x-auto">
              {this.state.error.message}
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={this.handleReset}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-sm flex items-center gap-2 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Component</span>
            </button>
            {this.props.fallbackScreen && (
              <button
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  this.props.fallbackScreen?.();
                }}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center gap-2 transition-colors"
              >
                <Home className="w-3.5 h-3.5 text-slate-500" />
                <span>Return to Command Centre</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

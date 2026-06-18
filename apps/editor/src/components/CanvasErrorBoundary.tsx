import { Component, ErrorInfo, ReactNode, createRef } from 'react';
import { Button } from '@imagerush/ui';
import { AlertTriangle, RefreshCcw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackRenderer?: (error: Error, resetErrorBoundary: () => void) => ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class CanvasErrorBoundary extends Component<Props, State> {
  private containerRef = createRef<HTMLDivElement>();

  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Report crash to external telemetry (e.g., Sentry)
    console.error('Canvas Error Captured:', error, errorInfo);
    
    // Dispatch custom event for global logging
    window.dispatchEvent(new CustomEvent('canvas-crash', { 
      detail: { message: error.message, stack: errorInfo.componentStack } 
    }));

    // Attempt WebGL context cleanup
    this.cleanStaleContexts();
  }

  private cleanStaleContexts() {
    if (!this.containerRef.current) return;
    const canvasElements = this.containerRef.current.querySelectorAll('canvas');
    canvasElements.forEach(canvas => {
      const gl = canvas.getContext('webgl') || canvas.getContext('webgl2');
      if (gl) {
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
      }
    });
  }

  private resetBoundary = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallbackRenderer) {
        return this.props.fallbackRenderer(this.state.error!, this.resetBoundary);
      }

      return (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-900 border-2 border-dashed border-red-500/50 rounded-xl p-6 text-center space-y-4">
          <div className="p-4 bg-red-100 dark:bg-red-900/30 rounded-full text-red-600 dark:text-red-400">
            <AlertTriangle className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">Canvas Engine Crash</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
              An unsupported filter, corrupted image asset, or out-of-memory error caused the rendering engine to halt.
            </p>
          </div>
          <div className="p-3 bg-zinc-200 dark:bg-zinc-800 rounded-md text-xs font-mono text-red-600 dark:text-red-400 max-w-lg overflow-x-auto text-left w-full shadow-inner border border-zinc-300 dark:border-zinc-700">
            {this.state.error?.message}
          </div>
          <div className="flex gap-4 mt-6">
            <Button onClick={this.resetBoundary} variant="secondary" className="gap-2">
              <RefreshCcw className="w-4 h-4" /> Restart Canvas Engine
            </Button>
            <Button onClick={() => window.location.assign('/dashboard')} variant="ghost" className="gap-2">
              <Home className="w-4 h-4" /> Return to Dashboard
            </Button>
          </div>
        </div>
      );
    }

    return <div ref={this.containerRef} style={{ display: 'contents' }}>{this.props.children}</div>;
  }
}

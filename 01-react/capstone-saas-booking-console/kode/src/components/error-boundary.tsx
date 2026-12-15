// File: src/components/error-boundary.tsx
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onRetry?: (() => void) | undefined;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Akan diteruskan ke OpenTelemetry Web di Milestone M3.
  }

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="error-banner" role="alert">
          <p>Terjadi kesalahan: {this.state.error.message}</p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              this.props.onRetry?.();
              this.setState({ error: null });
            }}
          >
            Muat ulang
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

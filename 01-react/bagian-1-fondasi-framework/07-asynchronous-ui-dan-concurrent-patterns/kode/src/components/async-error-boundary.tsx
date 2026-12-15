// File: src/components/async-error-boundary.tsx
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AsyncErrorBoundaryProps {
  children: ReactNode;
  onRetry?: (() => void) | undefined;
}

interface AsyncErrorBoundaryState {
  error: Error | null;
}

export class AsyncErrorBoundary extends Component<
  AsyncErrorBoundaryProps,
  AsyncErrorBoundaryState
> {
  override state: AsyncErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AsyncErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Telemetry produksi akan diteruskan ke OpenTelemetry pada Bagian III.
  }

  private handleRetry = (): void => {
    this.props.onRetry?.();
    this.setState({ error: null });
  };

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="error-box" role="alert">
          <p>
            <strong>Gagal memuat detail slot:</strong> {this.state.error.message}
          </p>
          <button type="button" onClick={this.handleRetry}>
            Coba lagi
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { Alert } from "./Feedback";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Custom fallback; receives a reset callback. */
  fallback?: (reset: () => void) => ReactNode;
  /** Short name of the area, used in the default message. */
  area?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Contains render errors to one area of the page instead of blanking the app. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[RxGuard] ${this.props.area ?? "UI"} crashed`, error, info.componentStack);
  }

  private reset = () => this.setState({ error: null });

  override render(): ReactNode {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(this.reset);
    return (
      <Alert
        tone="error"
        title={`${this.props.area ?? "This section"} hit an unexpected error.`}
        onRetry={this.reset}
      >
        Your data is safe in this browser. Try again, or reload the page.
      </Alert>
    );
  }
}

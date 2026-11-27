import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Dashboard render failed", error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="grid min-h-[calc(100dvh-56px)] place-items-center p-6">
          <div role="alert" className="max-w-md rounded-xl border border-line bg-surface p-6 text-center shadow-overlay">
            <h1 className="text-[17px] font-semibold text-ink">Something went wrong on this page</h1>
            <p className="mt-2 text-sm leading-6 text-ink-secondary">Your documents are safe. Reload the page to reconnect.</p>
            <button className="btn-primary mt-4" onClick={() => window.location.reload()} type="button">
              Reload page
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

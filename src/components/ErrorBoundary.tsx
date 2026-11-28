import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        readable = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F8F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E8E2] rounded-xl p-8 space-y-4">
            <div className="flex items-center gap-3 text-amber-700">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-xl font-semibold text-[#263238]">Something interrupted the session</h2>
            </div>
            <p className="text-sm text-[#546E7A] leading-relaxed break-words">
              {this.state.message || 'An unexpected error occurred while processing your request.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-sm font-medium hover:bg-[#154A19] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload ZeroWaste
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

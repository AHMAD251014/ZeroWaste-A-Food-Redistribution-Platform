import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      let parsedMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          parsedMsg = `${parsed.error} (${parsed.operationType} on ${parsed.path})`;
        }
      } catch {
        // Use raw message
      }

      return (
        <div className="min-h-screen bg-[#F5F8F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#DCE5DC] rounded-xl p-8">
            <div className="flex items-center gap-3 text-amber-700 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-xl font-semibold text-[#263238]">
                Operation Interrupted
              </h1>
            </div>
            <p className="text-sm text-[#546E7A] leading-relaxed mb-6 break-words">
              {parsedMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-sm font-medium hover:bg-[#226B27] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload ZeroWaste
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

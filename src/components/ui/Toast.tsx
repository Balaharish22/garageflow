import { useEffect } from 'react';
import { Check, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      className="no-print fixed bottom-20 md:bottom-6 left-4 right-4 md:left-auto md:right-6 z-50 flex justify-center md:justify-end pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-auto flex items-center gap-3 px-4 py-3 bg-navy-900 text-white text-sm font-medium rounded-lg shadow-lg max-w-md w-full sm:w-auto animate-sheet-up">
        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
        <span className="flex-1 truncate">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-slate-400 hover:text-white transition-colors shrink-0 p-1"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { useToastStore } from '../../store/toastStore';

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();

  if (toasts.length === 0) return null;

  const icons = {
    success: <CheckCircle2 className="w-4 h-4 text-success shrink-0" />,
    warning: <AlertTriangle className="w-4 h-4 text-warning shrink-0" />,
    error: <XCircle className="w-4 h-4 text-error shrink-0" />,
    info: <Info className="w-4 h-4 text-primary shrink-0" />,
  };

  return (
    <div
      aria-live="polite"
      data-testid="top-center-notifications"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 max-w-md w-full pointer-events-none px-4"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto w-full flex items-start gap-3 p-3.5 rounded-2xl bg-card/95 backdrop-blur-md border border-subtle shadow-2xl"
        >
          {icons[toast.variant]}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-main">{toast.title}</p>
            {toast.description && <p className="text-xs text-muted mt-0.5">{toast.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            className="text-muted hover:text-main p-1 rounded-lg hover:bg-app transition-colors"
            aria-label="Close notification"
            title="Close notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

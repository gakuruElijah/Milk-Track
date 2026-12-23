import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Icon } from './Icon';

type ToastVariant = 'error' | 'success' | 'info';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    const id = nextId++;
    setToasts((prev) => [...prev, { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-20 sm:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((toast) => {
          const styles =
            toast.variant === 'error'
              ? 'bg-light-error-container text-light-on-error-container border-light-error/30'
              : toast.variant === 'success'
                ? 'bg-success-container text-on-success-container border-success/30'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant';
          const iconName =
            toast.variant === 'error'
              ? 'error'
              : toast.variant === 'success'
                ? 'check_circle'
                : 'info';

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto border rounded-md px-4 py-3 shadow-md flex items-center justify-between gap-3 ${styles}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon name={iconName} className="text-[20px] shrink-0" />
                <p className="font-body text-body-md break-words">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 hover:bg-black/5"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}

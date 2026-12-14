import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

let nextId = 1;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = nextId++;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const styleMap: Record<ToastType, { bg: string; icon: React.ReactNode }> = {
    success: {
      bg: 'bg-[#10241B] text-[#F2F5F2] border-emerald-700',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />,
    },
    error: {
      bg: 'bg-red-950 text-red-50 border-red-700',
      icon: <XCircle className="w-4 h-4 text-red-300 shrink-0" aria-hidden="true" />,
    },
    warning: {
      bg: 'bg-amber-950 text-amber-50 border-amber-700',
      icon: <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />,
    },
    info: {
      bg: 'bg-[#122119] text-[#F2F5F2] border-stone-600',
      icon: <Info className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />,
    },
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => {
          const st = styleMap[t.type];
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-xl text-sm font-medium transition-all ${st.bg}`}
            >
              <div className="mt-0.5">{st.icon}</div>
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="opacity-75 hover:opacity-100 shrink-0 p-0.5 rounded"
                aria-label="Close notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};

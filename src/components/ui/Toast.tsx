'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const pushToast = React.useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border bg-[#191923] p-4 shadow-[0_12px_36px_rgba(0,0,0,0.55)]',
                toast.tone === 'success' && 'border-[#27C98A]/50',
                toast.tone === 'error' && 'border-[#F06464]/50',
                toast.tone === 'warning' && 'border-[#F2B84B]/50',
                toast.tone === 'info' && 'border-[#6C4DFF]/50'
              )}
            >
              {toast.tone === 'success' && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#27C98A]" />
              )}
              {toast.tone === 'error' && (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F06464]" />
              )}
              {toast.tone === 'warning' && (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F2B84B]" />
              )}
              {toast.tone === 'info' && (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#F5F5F7]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#9292A3]">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-1 text-[#9292A3] hover:bg-[#21212E] hover:text-[#F5F5F7] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return {
      pushToast: () => {},
    };
  }
  return ctx;
}

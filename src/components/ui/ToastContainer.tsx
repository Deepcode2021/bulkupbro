'use client';

import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useBulkLog } from '@/context/BulkLogContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useBulkLog();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 left-4 right-4 z-50 flex flex-col items-center gap-2 md:bottom-6 md:left-auto md:right-6 md:items-end"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'error'
            ? AlertCircle
            : toast.tone === 'info'
              ? Info
              : CheckCircle2;

        const iconColor =
          toast.tone === 'error'
            ? 'text-[#E06C65]'
            : toast.tone === 'info'
              ? 'text-[#969B94]'
              : 'text-[#B7F36B]';

        return (
          <div
            key={toast.id}
            className="animate-toast-in pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3 text-sm text-[#F5F5F0] shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
          >
            <div className="flex items-center gap-2.5">
              <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
              <span className="font-medium">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-[#969B94] transition-colors hover:text-[#F5F5F0]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

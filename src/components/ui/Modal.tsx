'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-md',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={`animate-modal-in w-full ${maxWidthClass} rounded-t-2xl border border-[#2A2E2A] bg-[#181A18] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] sm:rounded-2xl sm:p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2
              id="modal-title"
              className="text-lg font-semibold tracking-tight text-[#F5F5F0]"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-sm text-[#969B94]">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[#969B94] transition-colors hover:bg-[#262A26] hover:text-[#F5F5F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7F36B]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-sm">
      <p className="text-sm leading-relaxed text-[#969B94]">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-2 text-sm font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7F36B]/60"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={
            destructive
              ? 'rounded-xl bg-[#E06C65] px-4 py-2 text-sm font-semibold text-[#101110] transition-colors hover:bg-[#EB7D76] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E06C65]/70'
              : 'rounded-xl bg-[#B7F36B] px-4 py-2 text-sm font-semibold text-[#101110] transition-colors hover:bg-[#C6F785] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B7F36B]/70'
          }
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

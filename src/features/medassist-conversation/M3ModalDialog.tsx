import React, { useEffect, useRef } from 'react';

export interface M3ModalDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  descriptionId?: string;
  size?: 'compact' | 'wide';
  tone?: 'default' | 'emergency';
  closeLabel?: string;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR = [
  'a[href]:not([tabindex="-1"])',
  'button:not([disabled]):not([tabindex="-1"])',
  'input:not([disabled]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
  'md-filled-button:not([disabled])',
  'md-outlined-button:not([disabled])',
  'md-filled-tonal-button:not([disabled])',
  'md-text-button:not([disabled])',
  'md-elevated-button:not([disabled])',
  'md-icon-button:not([disabled])',
  'md-outlined-text-field:not([disabled])',
  'md-filled-text-field:not([disabled])',
].join(', ');

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter(el => {
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && !el.hasAttribute('aria-hidden');
  });
}

/**
 * Accessible Material 3 modal dialog with focus trapping, Escape handling,
 * responsive sheet adaptation on narrow screens, and focus restoration.
 */
export const M3ModalDialog: React.FC<M3ModalDialogProps> = ({
  open,
  onClose,
  titleId,
  descriptionId,
  size = 'compact',
  tone = 'default',
  closeLabel = 'Close dialog',
  children,
}) => {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const surface = surfaceRef.current;
      if (!surface) return;
      const focusables = getFocusableElements(surface);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        surface.focus();
      }
    }, 10);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const surface = surfaceRef.current;
      const focusables = getFocusableElements(surface);
      if (focusables.length === 0) {
        event.preventDefault();
        surface?.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey) {
        if (!active || active === first || !surface?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !surface?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === 'function' && prev.isConnected) {
        prev.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="medassist-modal-backdrop"
      role="presentation"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={surfaceRef}
        className={`medassist-modal-surface medassist-modal-${size} medassist-modal-tone-${tone}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        aria-label={closeLabel ? undefined : 'Dialog'}
      >
        {children}
      </div>
    </div>
  );
};

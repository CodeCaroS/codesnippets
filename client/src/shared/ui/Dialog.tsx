import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';

/** Native modal dialog: the browser provides focus trapping, Escape and focus return. */
export const Dialog = ({ children, label, onClose }: { children: ReactNode; label: string; onClose: () => void }) => {
  const ref = useRef<HTMLDialogElement>(null);

  // Layout effect: closing must happen before removal from the page, or the browser cannot return focus.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      aria-label={label}
      className="reference-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      ref={ref}
    >
      {children}
    </dialog>
  );
};

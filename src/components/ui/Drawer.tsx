"use client";

import { cn } from "@/lib/utils";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "./Button";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Side drawer built on the native <dialog> element: modal focus trapping,
 * Escape to close, inert background and focus restoration come for free.
 */
export function Drawer({ open, onClose, title, description, children, footer }: DrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Clicking the backdrop (the dialog element itself) closes the drawer.
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        "bg-surface-solid text-fg border-line fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-full max-w-lg border-l p-0 shadow-2xl",
        "open:animate-[drawer-in_220ms_ease-out]",
      )}
    >
      <div className="flex h-full flex-col">
        <header className="border-line flex items-start justify-between gap-4 border-b px-6 py-5">
          <div>
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="text-muted mt-1 text-sm">
                {description}
              </p>
            ) : null}
          </div>
          <Button variant="ghost" size="icon" icon="x" aria-label="Close" onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <footer className="border-line border-t px-6 py-4">{footer}</footer> : null}
      </div>
    </dialog>
  );
}

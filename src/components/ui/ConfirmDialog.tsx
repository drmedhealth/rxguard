"use client";

import { cn } from "@/lib/utils";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { create } from "zustand";
import { Button } from "./Button";
import { Input } from "./Field";

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" styles the confirm button as destructive. */
  tone?: "danger" | "default";
  /** When set, the user must type this exact text before confirming. */
  requireText?: string;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

interface ConfirmState {
  pending: PendingConfirm | null;
  open: (request: PendingConfirm) => void;
  settle: (ok: boolean) => void;
}

const useConfirmStore = create<ConfirmState>()((set, get) => ({
  pending: null,
  open: (request) => {
    // Only one dialog at a time: a new request cancels the previous one.
    get().pending?.resolve(false);
    set({ pending: request });
  },
  settle: (ok) => {
    get().pending?.resolve(ok);
    set({ pending: null });
  },
}));

/**
 * Asks the user to confirm an action in an accessible modal dialog (native
 * <dialog>: focus trap, Escape to cancel). Resolves true only on confirm.
 */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => useConfirmStore.getState().open({ ...options, resolve }));
}

/** Renders the active confirm dialog. Mounted once in Providers. */
export function ConfirmHost() {
  const pending = useConfirmStore((s) => s.pending);
  const settle = useConfirmStore((s) => s.settle);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const [typed, setTyped] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (pending && !dialog.open) dialog.showModal();
    if (!pending && dialog.open) dialog.close();
  }, [pending]);

  const requireText = pending?.requireText;
  const canConfirm = !requireText || typed.trim() === requireText;
  const close = (ok: boolean) => {
    setTyped("");
    settle(ok);
  };

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={pending?.description ? descId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        close(false);
      }}
      className="bg-surface-solid text-fg border-line mx-auto mt-[18vh] w-[min(28rem,calc(100%-2rem))] rounded-2xl border p-0 shadow-2xl"
    >
      {pending ? (
        <form
          method="dialog"
          className="flex flex-col gap-4 p-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (canConfirm) close(true);
          }}
        >
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {pending.title}
          </h2>
          {pending.description ? (
            <div id={descId} className="text-muted text-sm">
              {pending.description}
            </div>
          ) : null}
          {requireText ? (
            <label className="flex flex-col gap-1.5 text-sm">
              <span>
                Type <strong className="text-fg font-mono">{requireText}</strong> to confirm
              </span>
              <Input
                autoFocus
                autoComplete="off"
                spellCheck={false}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            </label>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => close(false)} autoFocus={!requireText}>
              {pending.cancelLabel ?? "Cancel"}
            </Button>
            <Button
              type="submit"
              variant={pending.tone === "danger" ? "danger" : "primary"}
              disabled={!canConfirm}
              className={cn(pending.tone === "danger" && "font-semibold")}
            >
              {pending.confirmLabel ?? "Confirm"}
            </Button>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}

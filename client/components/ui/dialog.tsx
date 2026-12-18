"use client";

import { useId, useRef, type ReactNode } from "react";
import { Button } from "./primitives";

export function Dialog({
  trigger,
  title,
  children,
  placement = "center",
  wide = false,
}: {
  trigger: string;
  title: string;
  children: ReactNode;
  placement?: "center" | "end";
  wide?: boolean;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  return (
    <>
      <Button
        variant="secondary"
        onClick={(event) => {
          opener.current = event.currentTarget;
          dialog.current?.showModal();
        }}
      >
        {trigger}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => opener.current?.focus()}
        className={`fixed max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto overscroll-contain border border-interactive bg-surface p-5 text-primary shadow-overlay backdrop:bg-black/70 sm:p-7 ${wide ? "max-w-4xl" : "max-w-md"} ${placement === "end" ? "inset-y-0 right-0 left-auto mr-0 my-auto rounded-l-panel" : "m-auto rounded-panel"}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-semibold">
            {title}
          </h2>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            Close
          </Button>
        </div>
        {children}
      </dialog>
    </>
  );
}

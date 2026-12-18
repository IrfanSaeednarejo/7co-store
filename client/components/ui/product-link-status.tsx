"use client";

import { useLinkStatus } from "next/link";

export function ProductLinkStatus() {
  const { pending } = useLinkStatus();
  return (
    <span
      role="status"
      className={
        pending
          ? "absolute bottom-2 left-2 rounded-control bg-canvas px-2 py-1 text-xs text-primary"
          : "sr-only"
      }
    >
      {pending ? "Loading watch…" : ""}
    </span>
  );
}

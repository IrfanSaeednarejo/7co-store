"use client";

import { useState } from "react";

export function CopyTrackingLink() {
  const [message, setMessage] = useState("");
  return <span className="inline-flex flex-wrap items-center gap-2">
    <button type="button" className="min-h-11 rounded-control border border-interactive px-3 text-accent" onClick={async () => {
      try { await navigator.clipboard.writeText(window.location.href); setMessage("Private tracking link copied."); }
      catch { setMessage("Could not copy. Select the reference above instead."); }
    }}>Copy private tracking link</button>
    <span role="status" className="text-sm text-secondary">{message}</span>
  </span>;
}

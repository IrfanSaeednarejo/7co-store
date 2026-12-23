"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { OrderReferenceSchema } from "@sevenco/shared";
import { Container } from "../../components/ui/primitives";
import styles from "./tracking.module.css";

export default function TrackOrderEntry() {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = reference.trim().toUpperCase();
    if (!OrderReferenceSchema.safeParse(value).success) { setError("Enter your full private order reference."); return; }
    setError("");
    router.push(`/track-order/${encodeURIComponent(value)}`);
  }
  return <main className={styles.tracking}><Container><div className={styles.content}>
    <h1 className={styles.title}>Track Order</h1>
    <p className={styles.intro}>Enter the private reference from your order receipt. Anyone with this reference can view your order progress.</p>
    <form onSubmit={submit} className={`${styles.entryForm} space-y-4`}>
      <label htmlFor="tracking-reference" className="block font-medium">Private order reference</label>
      <input id="tracking-reference" value={reference} onChange={(event) => setReference(event.target.value)} autoComplete="off" spellCheck={false}
        aria-invalid={Boolean(error)} aria-describedby={error ? "tracking-error" : undefined}
        className="min-h-11 w-full rounded-control border border-muted bg-surface px-3 font-mono text-primary" />
      {error && <p id="tracking-error" role="alert" className="text-error">{error}</p>}
      <button type="submit" className="min-h-11 rounded-control bg-accent px-5 font-semibold text-canvas">View progress</button>
    </form>
  </div></Container></main>;
}

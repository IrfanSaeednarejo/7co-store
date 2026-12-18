"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "../../../components/ui/primitives";

export function ReceiptControls({ reference }: { reference?: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div className="mt-3">
      {reference ? (
        <>
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(reference);
                setMessage("Reference copied.");
              } catch {
                setMessage("Select the reference to copy it manually.");
              }
            }}
          >
            Copy reference
          </Button>
          <p role="status" className="mt-2 text-sm text-secondary">
            {message}
          </p>
        </>
      ) : (
        <Button
          variant="secondary"
          pending={pending}
          onClick={() => startTransition(() => router.refresh())}
        >
          {pending ? "Retrying…" : "Try again"}
        </Button>
      )}
    </div>
  );
}

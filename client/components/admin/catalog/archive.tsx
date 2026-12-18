"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "../../ui/dialog";
import { Button } from "../../ui/primitives";
import { actionMessage, catalogAction } from "./actions";

export function ArchiveRecord({
  kind,
  id,
  name,
  revision,
  csrfToken,
}: {
  kind: "products" | "brands" | "categories";
  id: string;
  name: string;
  revision: number;
  csrfToken: string;
}) {
  const lock = useRef(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();
  return (
    <>
      <Dialog trigger="Archive" title={`Archive ${name}?`}>
        <p className="mb-4 text-sm text-secondary">
          {kind === "products"
            ? "This product will disappear from the storefront. Existing order snapshots retain its details."
            : "This record will disappear from storefront filters. Reassign or archive products that still reference it first."}
        </p>
        {error && (
          <p role="alert" className="mb-3 text-sm text-error">
            {error}
          </p>
        )}
        <Button
          pending={pending}
          onClick={async (event) => {
            if (lock.current) return;
            const dialog = event.currentTarget.closest("dialog");
            lock.current = true;
            setPending(true);
            setError("");
            try {
              await catalogAction(`${kind}/${id}`, csrfToken, "DELETE", { revision });
              setMessage("Archived.");
              dialog?.close();
              router.refresh();
            } catch (failure) {
              setError(actionMessage(failure));
            } finally {
              lock.current = false;
              setPending(false);
            }
          }}
        >
          Confirm archive
        </Button>
      </Dialog>
      <span role="status" className="sr-only">
        {message}
      </span>
    </>
  );
}

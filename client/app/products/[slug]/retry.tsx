"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../../../components/ui/primitives";

export function RetryProduct() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      pending={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? "Retrying…" : "Try again"}
    </Button>
  );
}

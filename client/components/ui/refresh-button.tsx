"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "./primitives";

export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="secondary" pending={pending} onClick={() => start(() => router.refresh())}>
      {pending ? "Retrying…" : "Try again"}
    </Button>
  );
}

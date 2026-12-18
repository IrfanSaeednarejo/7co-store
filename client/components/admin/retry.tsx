"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/primitives";

export function RetryAdmin() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="secondary" pending={pending} onClick={() => start(() => router.refresh())}>
      {pending ? "Retrying…" : "Try again"}
    </Button>
  );
}

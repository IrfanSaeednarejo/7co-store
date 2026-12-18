"use client";

import { useRef, useState, type FormEvent } from "react";
import { AdminLoginSchema } from "@sevenco/shared";
import { Button, StatusPanel } from "../../../components/ui/primitives";
import { TextField } from "../../../components/ui/text-field";

export function LoginForm({ destination }: { destination: string }) {
  const form = useRef<HTMLFormElement>(null);
  const locked = useRef(false);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  function focus(name: string) {
    requestAnimationFrame(() => {
      const input = form.current?.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.focus();
    });
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const data = new FormData(event.currentTarget);
    const parsed = AdminLoginSchema.safeParse({
      email: data.get("email"),
      password: data.get("password"),
    });
    setError("");
    setFields({});
    if (!parsed.success) {
      const invalid = Object.fromEntries(
        parsed.error.issues.map((issue) => {
          const name = String(issue.path[0]);
          return [
            name,
            name === "email" ? "Enter a valid staff email address." : "Enter your password.",
          ];
        }),
      );
      setFields(invalid);
      focus(invalid.email ? "email" : "password");
      return;
    }

    locked.current = true;
    setPending(true);
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok) {
        window.location.replace(destination);
        return;
      }
      setError(
        response.status === 401
          ? "Email or password is incorrect."
          : response.status === 429
            ? "Too many sign-in attempts. Try again later."
            : "Staff sign-in is temporarily unavailable. Try again.",
      );
    } catch {
      setError("Staff sign-in is temporarily unavailable. Try again.");
    }
    const input = form.current?.elements.namedItem("password");
    if (input instanceof HTMLInputElement) input.value = "";
    setVisible(false);
    locked.current = false;
    setPending(false);
    focus("password");
  }

  return (
    <form ref={form} method="post" onSubmit={signIn} noValidate className="space-y-5">
      {error && <StatusPanel title={error} error />}
      <TextField
        name="email"
        label="Staff email"
        type="email"
        autoComplete="username"
        required
        maxLength={254}
        readOnly={pending}
        error={fields.email}
      />
      <div className="space-y-2">
        <TextField
          id="staff-password"
          name="password"
          label="Password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          required
          maxLength={256}
          readOnly={pending}
          error={fields.password}
        />
        <Button
          variant="secondary"
          aria-controls="staff-password"
          aria-pressed={visible}
          aria-label="Show password"
          onClick={() => setVisible((previous) => !previous)}
        >
          {visible ? "Hide password" : "Show password"}
        </Button>
      </div>
      <Button type="submit" pending={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

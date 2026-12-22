"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminSessionResponseSchema, type AdminSessionView } from "@sevenco/shared";
import { Button, Container, StatusPanel } from "../ui/primitives";
import { adminLoginPath } from "../../lib/admin-path";

export function AdminWorkspace({
  initial,
  children,
}: {
  initial: AdminSessionView;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [session, setSession] = useState(initial);
  const [unavailable, setUnavailable] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const leaving = useRef(false);

  const signIn = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    window.location.replace(adminLoginPath(window.location.pathname));
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(signIn, session.expiresInMs);
    return () => window.clearTimeout(timeout);
  }, [session, signIn]);

  useEffect(() => {
    let active = true;
    let check: AbortController | undefined;
    async function checkSession() {
      if (document.visibilityState !== "visible" || check || locked.current) return;
      check = new AbortController();
      try {
        const result = await fetch("/api/admin/auth/session", {
          cache: "no-store",
          signal: AbortSignal.any([check.signal, AbortSignal.timeout(8000)]),
        });
        if (!active || locked.current) return;
        if (result.status === 401) {
          signIn();
          return;
        }
        if (!result.ok) throw new Error("Staff session unavailable.");
        const next = AdminSessionResponseSchema.parse(await result.json());
        if (active && !locked.current) {
          setSession(next.data);
          setUnavailable(false);
        }
      } catch {
        if (active && !locked.current) setUnavailable(true);
      } finally {
        check = undefined;
      }
    }
    const onRestore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setUnavailable(true);
        void checkSession();
      }
    };
    const channel =
      typeof BroadcastChannel === "function" ? new BroadcastChannel("sevenco-admin-session") : null;
    if (channel)
      channel.onmessage = (event: MessageEvent) => {
        if (event.data === "signed-out") signIn();
      };
    window.addEventListener("focus", checkSession);
    window.addEventListener("pageshow", onRestore);
    document.addEventListener("visibilitychange", checkSession);
    return () => {
      active = false;
      check?.abort();
      channel?.close();
      window.removeEventListener("focus", checkSession);
      window.removeEventListener("pageshow", onRestore);
      document.removeEventListener("visibilitychange", checkSession);
    };
  }, [signIn]);

  async function signOut() {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      const result = await fetch("/api/admin/auth/logout", {
        method: "POST",
        headers: { "X-CSRF-Token": session.csrfToken },
        signal: AbortSignal.timeout(10000),
      });
      if (result.ok || result.status === 401) {
        if (typeof BroadcastChannel === "function") {
          const channel = new BroadcastChannel("sevenco-admin-session");
          channel.postMessage("signed-out");
          channel.close();
        }
        signIn();
        return;
      }
    } catch {
      // Keep the current page visible if the server could not end the session.
    }
    setError("Couldn’t sign out. Try again.");
    setPending(false);
    locked.current = false;
  }

  return (
    <main className="py-6 sm:py-9">
      <Container>
        {unavailable ? (
          <div className="mt-6">
            <StatusPanel title="Couldn’t verify your staff session" error>
              <Button variant="secondary" onClick={() => window.location.reload()}>
                Try again
              </Button>
            </StatusPanel>
          </div>
        ) : (
          <>
            <div className="mb-7 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-interactive pb-3">
              <nav aria-label="Staff navigation" className="flex flex-wrap gap-4">
                <Link
                  href="/admin"
                  aria-current={pathname === "/admin" ? "page" : undefined}
                  className="inline-flex min-h-11 items-center text-sm aria-[current=page]:text-accent hover:underline"
                >
                  Overview
                </Link>
                <Link
                  href="/admin/orders"
                  aria-current={pathname.startsWith("/admin/orders") ? "page" : undefined}
                  className="inline-flex min-h-11 items-center text-sm aria-[current=page]:text-accent hover:underline"
                >
                  Orders
                </Link>
                <Link href="/admin/shipments" aria-current={pathname.startsWith("/admin/shipments") ? "page" : undefined} className="inline-flex min-h-11 items-center text-sm aria-[current=page]:text-accent hover:underline">Shipments</Link>
                <Link href="/admin/reconciliation" aria-current={pathname.startsWith("/admin/reconciliation") ? "page" : undefined} className="inline-flex min-h-11 items-center text-sm aria-[current=page]:text-accent hover:underline">Reconciliation</Link>
                <Link href="/admin/reporting" aria-current={pathname.startsWith("/admin/reporting") ? "page" : undefined} className="inline-flex min-h-11 items-center text-sm aria-[current=page]:text-accent hover:underline">Reports</Link>
                {["Products", "Inventory", "Categories", "Brands"].map((label) => {
                  const href = `/admin/${label.toLowerCase()}`;
                  return (
                    <Link
                      key={label}
                      href={href}
                      aria-current={
                        pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined
                      }
                      className="inline-flex min-h-11 items-center text-sm aria-[current=page]:text-accent hover:underline"
                    >
                      {label}
                    </Link>
                  );
                })}
                <Link href="/admin/settings/delivery" aria-current={pathname.startsWith("/admin/settings") ? "page" : undefined} className="inline-flex min-h-11 items-center text-sm aria-[current=page]:text-accent hover:underline">Delivery settings</Link>
              </nav>
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <span className="min-w-0 text-sm text-secondary [overflow-wrap:anywhere]">
                  {session.admin.displayName}
                </span>
                <Button onClick={signOut} variant="secondary" pending={pending}>
                  {pending ? "Signing out…" : "Sign out"}
                </Button>
              </div>
            </div>
            {error && (
              <p role="alert" className="mt-3 text-sm text-error">
                {error}
              </p>
            )}
            {children}
          </>
        )}
      </Container>
    </main>
  );
}

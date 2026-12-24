import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppearanceControl } from "../../components/appearance";
import { Container } from "../../components/ui/primitives";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-interactive">
        <Container>
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4">
            <Link
              href="/admin"
              className="inline-flex min-h-11 items-center text-sm font-semibold tracking-[0.08em]"
            >
              SEVENCO STORE
            </Link>
            <div className="flex flex-wrap items-center gap-x-4">
            <AppearanceControl id="admin-appearance" />
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-sm text-secondary hover:underline"
            >
              View storefront
            </Link>
            </div>
          </div>
        </Container>
      </header>
      {children}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { CartProvider, CartTrigger } from "../components/cart/cart-state";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Sevenco Store | Watches",
    template: "%s | Sevenco Store",
  },
  description: "Browse watches from Sevenco Store.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas font-sans text-primary antialiased">
        <CartProvider>
          <header className="border-b border-interactive">
            <div className="mx-auto flex h-16 max-w-7xl items-center px-5 sm:px-8">
              <Link
                href="/"
                aria-label="Sevenco Store home"
                className="rounded-control text-sm font-semibold tracking-[0.08em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                SEVENCO STORE
              </Link>
              <nav
                aria-label="Main navigation"
                className="ml-auto flex items-center gap-1 sm:gap-3"
              >
                <Link
                  href="/catalog"
                  className="inline-flex min-h-11 items-center px-3 text-sm text-secondary hover:text-primary"
                >
                  Watches
                </Link>
                <CartTrigger />
              </nav>
            </div>
          </header>
          {children}
        </CartProvider>
      </body>
    </html>
  );
}

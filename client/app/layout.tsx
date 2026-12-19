import type { Metadata } from "next";
import { CartProvider } from "../components/cart/cart-state";
import { StorefrontFooter, StorefrontHeader } from "../components/storefront-header";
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
          <StorefrontHeader />
          {children}
          <StorefrontFooter />
        </CartProvider>
      </body>
    </html>
  );
}

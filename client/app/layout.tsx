import type { Metadata } from "next";
import { AppearanceProvider } from "../components/appearance";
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{localStorage.removeItem("sevenco.compare.v1")}catch(e){};var p;try{p=localStorage.getItem("sevenco.theme.v1")}catch(e){};var t=p==="light"||p==="dark"?p:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t})()` }} />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-primary antialiased">
        <AppearanceProvider>
        <CartProvider>
          <StorefrontHeader />
          {children}
          <StorefrontFooter />
        </CartProvider>
        </AppearanceProvider>
      </body>
    </html>
  );
}

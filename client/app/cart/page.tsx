import type { Metadata } from "next";
import { CartPage } from "./view";

export const metadata: Metadata = { title: "Cart", robots: { index: false, follow: true } };

export default function Page() {
  return <CartPage />;
}

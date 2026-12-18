import type { Metadata } from "next";
import { Checkout } from "./view";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function CheckoutPage() {
  return <Checkout />;
}

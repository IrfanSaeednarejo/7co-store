import type { Metadata } from "next";
import { CartPage } from "./view";

export const metadata: Metadata = { title: "Cart", robots: { index: false, follow: true } };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  return <CartPage returnedFromEmptyCheckout={(await searchParams).checkout === "empty"} />;
}

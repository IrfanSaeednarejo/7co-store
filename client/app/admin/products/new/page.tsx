import type { Metadata } from "next";
import { ProductScreen } from "../../../../components/admin/catalog/product-screen";

export const metadata: Metadata = { title: "New product" };
export default function Page() {
  return <ProductScreen />;
}

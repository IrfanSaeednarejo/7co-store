import type { Metadata } from "next";
import { ProductScreen } from "../../../../../components/admin/catalog/product-screen";

export const metadata: Metadata = { title: "Edit product" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProductScreen id={(await params).id} />;
}

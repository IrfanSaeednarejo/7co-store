import type { Metadata } from "next";
import { TaxonomyPage } from "../../../components/admin/catalog/taxonomy-page";

export const metadata: Metadata = { title: "Manage categories" };
export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <TaxonomyPage kind="categories" searchParams={searchParams} />;
}

import type { Metadata } from "next";
import { Container } from "../../components/ui/primitives";
import { ComparisonView } from "./view";

export const metadata: Metadata = { title: "Compare watches", robots: { index: false } };
export default function ComparePage() {
  return <main className="py-10"><Container><ComparisonView /></Container></main>;
}

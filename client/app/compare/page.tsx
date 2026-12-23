import type { Metadata } from "next";
import { Container } from "../../components/ui/primitives";
import { ComparisonView } from "./view";
import styles from "./compare.module.css";

export const metadata: Metadata = { title: "Compare watches", robots: { index: false } };
export default function ComparePage() {
  return <main className={styles.compare}><Container><ComparisonView /></Container></main>;
}

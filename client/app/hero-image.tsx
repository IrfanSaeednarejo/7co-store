"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "./home.module.css";

export function HeroImage({ src, alt }: { src: string; alt: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (failedSrc === src) return <div className={styles.heroImageFallback}>Product image unavailable</div>;
  return <Image src={src} alt={alt} fill priority sizes="(min-width: 1024px) 54vw, 100vw" className={styles.heroImage} onError={() => setFailedSrc(src)} />;
}

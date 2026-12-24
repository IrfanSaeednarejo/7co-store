"use client";

import Image from "next/image";
import { useState } from "react";

export function StorefrontImage({ src, alt, width, height, sizes, className, fallbackClassName }: {
  src: string; alt: string; width: number; height: number; sizes: string; className?: string; fallbackClassName?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (failedSrc === src) return <span className={fallbackClassName ?? "grid h-full w-full place-items-center p-2 text-center text-sm text-secondary"}>Image unavailable</span>;
  return <Image src={src} alt={alt} width={width} height={height} sizes={sizes} className={className} onError={() => setFailedSrc(src)} />;
}

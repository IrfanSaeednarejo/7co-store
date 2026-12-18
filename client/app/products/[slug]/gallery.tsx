"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { CatalogImage } from "@sevenco/shared";
import { Button } from "../../../components/ui/primitives";
import { Dialog } from "../../../components/ui/dialog";

export function Gallery({ images }: { images: CatalogImage[] }) {
  const [index, select] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const active = images[index];
  const available = active && !failed.includes(active.secureUrl);
  const step = (direction: number) =>
    select((current) => Math.min(images.length - 1, Math.max(0, current + direction)));

  return (
    <section aria-label="Product gallery" className="min-w-0">
      <div
        className="relative aspect-[4/5] overflow-hidden rounded-card bg-raised sm:aspect-square"
        onTouchStart={(event) => {
          const start = event.touches.length === 1 ? event.touches[0] : undefined;
          touch.current = start ? { x: start.clientX, y: start.clientY } : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={(event) => {
          const start = touch.current;
          const end = event.changedTouches[0];
          touch.current = null;
          if (!start || !end || images.length < 2) return;
          const x = end.clientX - start.x;
          const y = end.clientY - start.y;
          if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.3) step(x < 0 ? 1 : -1);
        }}
      >
        {available ? (
          <Image
            key={active.secureUrl}
            src={active.secureUrl}
            alt={active.alt}
            fill
            sizes="(min-width: 1024px) 54vw, 100vw"
            priority={index === 0}
            onError={() => setFailed((previous) => [...previous, active.secureUrl])}
            className="object-contain"
          />
        ) : (
          <p className="grid h-full place-items-center p-4 text-sm text-secondary">
            Product image unavailable
          </p>
        )}
      </div>
      {(available || images.length > 1) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {images.length > 1 && (
            <>
              <Button
                variant="secondary"
                disabled={index === 0}
                onClick={() => step(-1)}
                aria-label="Previous image"
              >
                Previous
              </Button>
              <p role="status" className="px-1 text-sm text-secondary">
                {index + 1} of {images.length}
              </p>
              <Button
                variant="secondary"
                disabled={index === images.length - 1}
                onClick={() => step(1)}
                aria-label="Next image"
              >
                Next
              </Button>
            </>
          )}
          {available && (
            <Dialog trigger="Enlarge image" title="Product image" wide>
              <Image
                src={active.secureUrl}
                alt={active.alt}
                width={active.width}
                height={active.height}
                sizes="(max-width: 900px) 90vw, 850px"
                className="max-h-[72dvh] w-full object-contain"
              />
            </Dialog>
          )}
        </div>
      )}
      {images.length > 1 && (
        <ul aria-label="Product images" className="mt-4 flex flex-wrap gap-2">
          {images.map((image, position) => (
            <li key={`${image.secureUrl}-${position}`}>
              <button
                type="button"
                onClick={() => select(position)}
                aria-pressed={index === position}
                aria-label={`View image ${position + 1}: ${image.alt}`}
                className={`relative block size-14 overflow-hidden rounded-control border-2 bg-raised ${index === position ? "border-accent" : "border-muted"}`}
              >
                {failed.includes(image.secureUrl) ? (
                  <span aria-hidden="true" className="text-sm text-secondary">
                    {position + 1}
                  </span>
                ) : (
                  <Image src={image.secureUrl} alt="" fill sizes="56px" className="object-cover" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

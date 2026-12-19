"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Button } from "../../../components/ui/primitives";
import styles from "./watch-viewer.module.css";

const preference = "(prefers-reduced-motion: reduce)";
function subscribe(notify: () => void) {
  const query = window.matchMedia(preference);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
function staticOnly() {
  return window.matchMedia(preference).matches || !CSS.supports("transform-style", "preserve-3d");
}

export function WatchViewer() {
  const panel = useId();
  const heading = useId();
  const [open, setOpen] = useState(false);
  const [angle, setAngle] = useState(0);
  const fixed = useSyncExternalStore(subscribe, staticOnly, () => true);
  return (
    <section className="mt-6 border-t border-interactive pt-4" aria-labelledby={heading}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id={heading} className="font-semibold">
            Watch viewer
          </h2>
          <p className="mt-1 text-sm text-secondary">
            Illustrative model. See the product photos for this watch’s details.
          </p>
        </div>
        <Button
          variant="secondary"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => {
            if (open) setAngle(0);
            setOpen(!open);
          }}
        >
          {open ? "Hide preview" : fixed ? "Show static preview" : "Explore 3D preview"}
        </Button>
      </div>
      <div id={panel} hidden={!open} className="mt-4">
        {open && (
          <>
            <div
              className={styles.stage}
              role="img"
              aria-label="Illustration of an analog watch with a round dial and strap"
            >
              <div
                className={styles.watch}
                style={{ transform: fixed ? undefined : `rotateY(${angle}deg)` }}
              >
                <div className={styles.strap} />
                {[0, 4, 8, 12, 16].map((depth) => (
                  <div
                    key={depth}
                    className={styles.case}
                    style={{ transform: `translateZ(${depth}px)` }}
                  />
                ))}
                <div className={styles.face}>
                  <span className={styles.ticks} />
                  <span className={styles.hands} />
                </div>
              </div>
            </div>
            {!fixed && (
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <label className="grid min-w-40 flex-1 gap-1 text-sm">
                  <span>
                    Rotate watch <span className="tabular-nums text-secondary">{angle}°</span>
                  </span>
                  <input
                    type="range"
                    min={-65}
                    max={65}
                    step={5}
                    value={angle}
                    onChange={(event) => setAngle(Number(event.currentTarget.value))}
                    className="h-11 w-full accent-accent"
                  />
                </label>
                <Button variant="secondary" disabled={angle === 0} onClick={() => setAngle(0)}>
                  Reset view
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

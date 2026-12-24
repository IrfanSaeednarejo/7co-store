"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./home.module.css";

export function SelectedWatchesRow({ children }: { children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const updateEdges = useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    setEdges({
      start: element.scrollLeft <= 1,
      end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    updateEdges();
    const observer = new ResizeObserver(updateEdges);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    element.addEventListener("scroll", updateEdges, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", updateEdges);
    };
  }, [updateEdges]);

  function move(direction: -1 | 1) {
    const element = scroller.current;
    if (!element) return;
    element.scrollBy({ left: direction * element.clientWidth * 0.8 });
  }

  return (
    <div className={styles.carousel}>
      <div className={styles.carouselControls} role="group" aria-label="Selected watches navigation">
        <button
          type="button"
          className={styles.carouselButton}
          disabled={edges.start}
          onClick={() => move(-1)}
          aria-label="Previous watches"
          aria-controls="selected-watches-row"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M20 12H4m6-6-6 6 6 6" />
          </svg>
        </button>
        <button
          type="button"
          className={styles.carouselButton}
          disabled={edges.end}
          onClick={() => move(1)}
          aria-label="Next watches"
          aria-controls="selected-watches-row"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 12h16m-6-6 6 6-6 6" />
          </svg>
        </button>
      </div>
      <div
        id="selected-watches-row"
        ref={scroller}
        className={styles.carouselScroller}
        role="region"
        aria-label="Selected watches"
        tabIndex={0}
      >
        {children}
      </div>
    </div>
  );
}

"use client";

import Image from "next/image";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import styles from "./home.module.css";

const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function HeroVideo() {
  const reducedMotion = useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(motionQuery).matches,
    () => true,
  );
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const toggle = useCallback(() => {
    const element = video.current;
    if (!element) return;
    if (element.paused) {
      void element.play().catch(() => setPlaying(false));
    } else {
      element.pause();
    }
  }, []);

  return (
    <>
      <div className={styles.heroVisual} aria-hidden="true">
        <Image
          src="/media/sevenco-hero-poster.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className={styles.heroPoster}
        />
        {!reducedMotion && !failed && (
          <video
            ref={video}
            className={styles.heroVideo}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/media/sevenco-hero-poster.jpg"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setFailed(true)}
            tabIndex={-1}
          >
            <source src="/media/sevenco-hero.mp4" type="video/mp4" />
          </video>
        )}
      </div>
      {!reducedMotion && !failed && (
        <button
          type="button"
          className={styles.videoControl}
          onClick={toggle}
          aria-label={playing ? "Pause hero video" : "Play hero video"}
        >
          {playing ? "Pause" : "Play"}
        </button>
      )}
    </>
  );
}


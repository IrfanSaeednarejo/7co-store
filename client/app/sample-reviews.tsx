"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import styles from "./home.module.css";

const samples = [
  { name: "Aisha R.", quote: "I enjoy finding a watch that feels right for everyday moments.", image: "/media/sample-watch-1.jpg" },
  { name: "Omar K.", quote: "A thoughtful detail can make a familiar piece feel special.", image: "/media/sample-watch-2.jpg" },
  { name: "Sara M.", quote: "I like a watch that works just as well for quiet days as celebrations.", image: "/media/sample-watch-3.jpg" },
];

export function SampleReviews() {
  const row = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  function move(direction: number) {
    row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.8 });
  }

  return <section className={styles.samples} aria-labelledby="sample-reviews-heading">
    <div className={styles.samplesInner}>
      <div className={styles.samplesHeader}>
        <div><h2 id="sample-reviews-heading">Sample reviews</h2><p>Fictional names and words, shown to illustrate the design.</p></div>
        <div className={styles.samplesControls} role="group" aria-label="Sample reviews navigation">
          <button type="button" onClick={() => move(-1)} aria-label="Previous sample reviews" aria-controls="sample-reviews-row"><span aria-hidden="true">←</span></button>
          <button type="button" onClick={() => move(1)} aria-label="Next sample reviews" aria-controls="sample-reviews-row"><span aria-hidden="true">→</span></button>
        </div>
      </div>
      <div id="sample-reviews-row" className={styles.samplesRow} ref={row} tabIndex={0} role="region" aria-label="Fictional sample reviews">
        {samples.map((sample, index) => <article className={`${styles.sampleCard} ${active === index ? styles.sampleActive : ""}`} key={sample.name}>
          <Image src={sample.image} alt="" fill sizes="(max-width: 767px) 85vw, 40vw" className={styles.sampleImage} />
          <button type="button" className={styles.sampleToggle} aria-expanded={active === index} onClick={() => setActive(active === index ? null : index)}>
            <span className={styles.sampleName}>{sample.name} <small>Fictional sample</small></span>
            <span className={styles.sampleQuote}>{sample.quote}</span>
            <span className={styles.samplePrompt}>{active === index ? "Hide sample" : "View sample"}</span>
          </button>
        </article>)}
      </div>
    </div>
  </section>;
}

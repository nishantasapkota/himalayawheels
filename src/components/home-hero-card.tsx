"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type HeroTourSlide = {
  slug: string;
  title: string;
  region: string;
  durationLabel: string;
  priceLabel: string;
  summary: string;
  img: string;
  alt: string;
};

const EXIT_MS = 180;
const REDUCED_EXIT_MS = 120;

export function HeroTourCard({ slides }: { slides: HeroTourSlide[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [closing, setClosing] = useState(false);
  const containerRef = useRef<HTMLElement>(null);
  const exitTimerRef = useRef<number | null>(null);

  const collapse = useCallback(() => {
    if (!expanded || closing) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setClosing(true);
    if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    exitTimerRef.current = window.setTimeout(() => {
      setExpanded(false);
      setClosing(false);
      exitTimerRef.current = null;
    }, reduced ? REDUCED_EXIT_MS : EXIT_MS);
  }, [expanded, closing]);

  const open = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    setClosing(false);
    setExpanded(true);
  }, []);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") collapse();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        collapse();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [expanded, collapse]);

  if (slides.length === 0) return null;
  const active = slides[activeIndex] ?? slides[0]!;

  return (
    <aside
      ref={containerRef}
      className={`hw-hero-card${expanded ? " is-expanded" : ""}${closing ? " is-closing" : ""}`}
      aria-label="Featured Himalayan overland tours"
    >
      <div className="hw-hero-card__surface">
        {!expanded ? (
          <button
            type="button"
            className="hw-hero-card__trigger"
            aria-expanded={false}
            onClick={open}
          >
            <span className="hw-hero-card__thumb">
              <img src={active.img} alt="" width={112} height={76} decoding="async" />
            </span>
            <span className="hw-hero-card__trigger-copy">
              <span className="hw-hero-card__trigger-kicker">
                Featured route · {active.priceLabel}
              </span>
              <span className="hw-hero-card__trigger-title">{active.title}</span>
            </span>
            <span className="hw-hero-card__trigger-icon" aria-hidden="true">
              <svg viewBox="0 0 14 14" width="13" height="13" fill="none">
                <path
                  d="M7 3v8M3 7h8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </button>
        ) : (
          <div
            className={`hw-hero-card__expanded${closing ? " is-closing" : ""}`}
            role="region"
            aria-label={active.title}
          >
            <a className="hw-hero-card__link" href={`/tours/${active.slug}`} data-cursor="View">
              <div className="hw-hero-card__media">
                <img src={active.img} alt={active.alt} width={480} height={270} decoding="async" />
                <span className="hw-hero-card__badge">{active.durationLabel}</span>
              </div>
              <div className="hw-hero-card__body">
                <div className="hw-hero-card__meta">
                  <span className="hw-hero-card__region">{active.region}</span>
                  <span className="hw-hero-card__price">{active.priceLabel}</span>
                </div>
                <p className="hw-hero-card__title">{active.title}</p>
                <p className="hw-hero-card__desc">{active.summary}</p>
              </div>
            </a>

            <button
              type="button"
              className="hw-hero-card__close"
              onClick={collapse}
              aria-label="Minimize featured route card"
            >
              <svg viewBox="0 0 14 14" width="12" height="12" fill="none" aria-hidden="true">
                <path
                  d="M3.5 7h7"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <div className="hw-hero-card__foot">
              {slides.length > 1 ? (
                <div className="hw-hero-card__dots" role="tablist" aria-label="Choose featured route">
                  {slides.map((slide, index) => (
                    <button
                      key={slide.slug}
                      type="button"
                      role="tab"
                      aria-selected={index === activeIndex}
                      aria-label={`Show ${slide.title}`}
                      className={`hw-hero-card__dot${index === activeIndex ? " is-active" : ""}`}
                      onClick={() => setActiveIndex(index)}
                    />
                  ))}
                </div>
              ) : (
                <span />
              )}
              <a className="hw-hero-card__more" href={`/tours/${active.slug}`}>
                View tour →
              </a>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

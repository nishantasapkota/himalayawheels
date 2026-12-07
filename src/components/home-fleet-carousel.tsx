"use client";

import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { EASE, MEDIA, SCROLL_TRIGGER } from "@/lib/motion";

const AUTOPLAY_MS = 6500;

export type FleetCarouselItem = {
  key: string;
  index: string;
  shortName: string;
  name: string;
  specs: string;
  detail: string;
  price: string;
  href: string;
  bookHref: string;
  img: string;
  alt: string;
  highlights: string[];
};

export function HomeFleetCarousel({ items }: { items: FleetCarouselItem[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const vehicleSlideRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLSpanElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef<number | null>(null);
  const hasMountedRef = useRef(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [inView, setInView] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(MEDIA.reduced);
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Track visibility so auto-slide only runs when on-screen
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // 1) Lenis-scrubbed continuous scroll parallax + weighty one-time entrance choreography
  useGSAP(
    () => {
      const el = rootRef.current;
      if (!el) return;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const scrollCar = el.querySelector<HTMLElement>("[data-fc-scroll='car']");
        const scrollInfo = el.querySelector<HTMLElement>("[data-fc-scroll='info']");
        const enterVehicle = el.querySelector<HTMLElement>("[data-fc-enter='vehicle']");
        const infoParts = el.querySelectorAll<HTMLElement>("[data-fc-enter='info']");
        const thumbs = el.querySelectorAll<HTMLElement>("[data-fc-enter='thumb']");

        // Weighty luxury entrance as the section enters the viewport
        const tl = gsap.timeline({
          defaults: { ease: EASE.expo },
          scrollTrigger: {
            trigger: el,
            start: "top 82%",
            once: true,
          },
        });

        if (enterVehicle) {
          tl.from(
            enterVehicle,
            {
              autoAlpha: 0,
              x: -115,
              scale: 0.92,
              duration: 1.45,
              ease: EASE.expo,
              clearProps: "transform,opacity,visibility",
            },
            0,
          );
        }
        if (infoParts.length > 0) {
          tl.from(
            infoParts,
            {
              autoAlpha: 0,
              y: 28,
              duration: 1.05,
              ease: EASE.out,
              stagger: 0.09,
              clearProps: "transform,opacity,visibility",
            },
            0.18,
          );
        }
        if (thumbs.length > 0) {
          tl.from(
            thumbs,
            {
              autoAlpha: 0,
              y: 18,
              duration: 0.85,
              ease: EASE.out,
              stagger: 0.07,
              clearProps: "transform,opacity,visibility",
            },
            0.48,
          );
        }

        // Continuous Lenis-scrubbed depth glide as the user scrolls past the showcase
        if (scrollCar) {
          gsap.fromTo(
            scrollCar,
            { x: -46, scale: 0.95 },
            {
              x: 28,
              scale: 1.02,
              ease: "none",
              scrollTrigger: {
                trigger: el,
                start: "top bottom",
                end: "bottom top",
                scrub: SCROLL_TRIGGER.scrub + 0.25,
              },
            },
          );
        }
        if (scrollInfo) {
          gsap.fromTo(
            scrollInfo,
            { y: 26 },
            {
              y: -22,
              ease: "none",
              scrollTrigger: {
                trigger: el,
                start: "top bottom",
                end: "bottom top",
                scrub: SCROLL_TRIGGER.scrub + 0.25,
              },
            },
          );
        }
      });

      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  // 2) Silky, unhurried GSAP slide transition whenever the active vehicle changes
  useGSAP(
    () => {
      if (!hasMountedRef.current) {
        hasMountedRef.current = true;
        return;
      }
      if (reducedMotion) return;

      const car = vehicleSlideRef.current;
      const shadow = shadowRef.current;
      const copy = copyRef.current;

      if (car) {
        gsap.fromTo(
          car,
          { autoAlpha: 0, x: direction * 96, scale: 0.94 },
          {
            autoAlpha: 1,
            x: 0,
            scale: 1,
            duration: 1.15,
            ease: EASE.expo,
            overwrite: "auto",
            clearProps: "transform",
          },
        );
      }
      if (shadow) {
        gsap.fromTo(
          shadow,
          { autoAlpha: 0, scaleX: 0.62 },
          {
            autoAlpha: 1,
            scaleX: 1,
            duration: 1.05,
            ease: EASE.out,
            overwrite: "auto",
            clearProps: "transform",
          },
        );
      }
      if (copy) {
        const children = Array.from(copy.children);
        gsap.fromTo(
          children,
          { autoAlpha: 0, y: 22 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.88,
            ease: EASE.out,
            stagger: 0.065,
            overwrite: "auto",
            clearProps: "transform",
          },
        );
      }
    },
    { dependencies: [activeIndex, direction, reducedMotion], scope: rootRef },
  );

  const goTo = useCallback(
    (nextIndex: number) => {
      if (items.length === 0) return;
      const wrapped = (nextIndex + items.length) % items.length;
      setActiveIndex((prev) => {
        if (wrapped === prev) return prev;
        setDirection(
          nextIndex > prev || (prev === items.length - 1 && nextIndex === 0) ? 1 : -1,
        );
        return wrapped;
      });
    },
    [items.length],
  );

  const isPlaying = inView && !hoverPaused && !userPaused && !reducedMotion && items.length > 1;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeIndex, items.length]);

  if (items.length === 0) return null;
  const active = items[activeIndex] ?? items[0]!;

  const onStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragStartX.current = e.clientX;
  };

  const onStagePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) < 42) return;
    goTo(dx < 0 ? activeIndex + 1 : activeIndex - 1);
  };

  return (
    <div
      ref={rootRef}
      className={`hw-fc${isPlaying ? " is-playing" : ""}`}
      role="region"
      aria-roledescription="carousel"
      aria-label="Vehicle classes with local drivers"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocusCapture={() => setHoverPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHoverPaused(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          goTo(activeIndex + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          goTo(activeIndex - 1);
        }
      }}
    >
      <div
        className="hw-fc__stage"
        onPointerDown={onStagePointerDown}
        onPointerUp={onStagePointerUp}
      >
        {/* Left column: Oversized open-ground vehicle display with Lenis scroll glide + GSAP slide */}
        <div className="hw-fc__showcase">
          <div className="hw-fc__visual" aria-live="polite">
            <div data-fc-scroll="car" className="hw-fc__vehicle-wrap">
              <div data-fc-enter="vehicle" className="hw-fc__vehicle-wrap">
                <div ref={vehicleSlideRef} className="hw-fc__vehicle">
                  <img
                    src={active.img}
                    alt={active.alt}
                    width={1100}
                    height={618}
                    decoding="async"
                  />
                  <span ref={shadowRef} className="hw-fc__shadow" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Clean vehicle details & CTA on top + image-only selector dock bottom-right */}
        <div className="hw-fc__info" data-fc-scroll="info">
          <div className="hw-fc__top" data-fc-enter="info">
            <span className="hw-fc__badge">
              {active.index} / 0{items.length} · {active.specs}
            </span>
            <div className="hw-fc__arrows">
              <button
                type="button"
                className="hw-fc__arrow"
                aria-pressed={userPaused}
                aria-label={userPaused ? "Resume auto-slide" : "Pause auto-slide"}
                title={userPaused ? "Play" : "Pause"}
                onClick={() => setUserPaused((p) => !p)}
              >
                {userPaused ? (
                  <svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true">
                    <path d="M3 2.2v7.6L9.5 6 3 2.2Z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true">
                    <rect x="2.5" y="2.2" width="2.4" height="7.6" rx="0.6" />
                    <rect x="7.1" y="2.2" width="2.4" height="7.6" rx="0.6" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                className="hw-fc__arrow"
                aria-label="Previous vehicle class"
                onClick={() => goTo(activeIndex - 1)}
              >
                <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
                  <path
                    d="M10 3.5L5.5 8 10 12.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                className="hw-fc__arrow"
                aria-label="Next vehicle class"
                onClick={() => goTo(activeIndex + 1)}
              >
                <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true">
                  <path
                    d="M6 3.5L10.5 8 6 12.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>

          <div ref={copyRef} className="hw-fc__copy">
            <h3 className="hw-fc__title" data-fc-enter="info">
              {active.name}
            </h3>
            <p className="hw-fc__desc" data-fc-enter="info">
              {active.detail}
            </p>

            <ul className="hw-fc__chips" data-fc-enter="info" aria-label="Included features">
              {active.highlights.map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>

            <div className="hw-fc__price-row" data-fc-enter="info">
              <span className="hw-fc__price">{active.price}</span>
              <span className="hw-fc__price-note">Driver, A/C &amp; Nepal Time dispatch</span>
            </div>

            <div className="hw-fc__cta-row" data-fc-enter="info">
              <a className="btn btn--primary hw-fc__cta" href={active.bookHref}>
                Book this class
                <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
                  <path className="m-arrow__stem" d="M1 6h8" />
                  <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
                </svg>
              </a>
              <a className="link hw-fc__more" href={active.href}>
                View vehicles
              </a>
            </div>
          </div>

          {/* Image-only sleek thumbnails anchored bottom-right */}
          <div className="hw-fc__dock" role="tablist" aria-label="Select a vehicle class">
            {items.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  data-fc-enter="thumb"
                  aria-selected={isActive}
                  aria-label={`${item.name} — ${item.price}`}
                  title={item.shortName}
                  className={`hw-fc__thumb${isActive ? " is-active" : ""}`}
                  onClick={() => goTo(idx)}
                >
                  <img
                    src={item.img}
                    alt=""
                    width={180}
                    height={101}
                    loading="lazy"
                    decoding="async"
                  />
                  {isActive ? (
                    <span
                      key={`prog-${activeIndex}`}
                      className="hw-fc__thumb-progress"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

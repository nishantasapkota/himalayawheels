"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { EASE, MAGNETIC, MEDIA } from "@/lib/motion";

/**
 * Pulls `el` toward the pointer while it hovers using direct GPU-composited
 * `x`/`y` transforms (avoiding inherited CSS custom properties that force
 * descendant style recalculation every frame).
 */
export function bindMagnetic(el: HTMLElement, strength: number = MAGNETIC.strength): () => void {
  const xTo = gsap.quickTo(el, "x", { duration: 0.4, ease: EASE.out });
  const yTo = gsap.quickTo(el, "y", { duration: 0.4, ease: EASE.out });

  const onMove = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    xTo((e.clientX - (r.left + r.width / 2)) * strength);
    yTo((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const onLeave = () => {
    gsap.to(el, {
      x: 0,
      y: 0,
      duration: MAGNETIC.returnDuration,
      ease: EASE.out,
      overwrite: true,
      clearProps: "transform",
    });
  };

  el.addEventListener("pointermove", onMove, { passive: true });
  el.addEventListener("pointerleave", onLeave, { passive: true });
  return () => {
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerleave", onLeave);
    gsap.set(el, { clearProps: "transform" });
  };
}

/**
 * Binds the magnetic pull to every `[data-magnetic]` element on the page.
 * Fine pointers only, never under reduced motion.
 */
export function MagneticField() {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(`${MEDIA.finePointer} and (prefers-reduced-motion: no-preference)`, () => {
      const cleanups = gsap.utils
        .toArray<HTMLElement>("[data-magnetic]")
        .map((el) => bindMagnetic(el, Number(el.dataset.magnetic) || MAGNETIC.strength));
      return () => cleanups.forEach((fn) => fn());
    });
  });
  return null;
}

/** Wrapper form for one-off use: makes its single inline-block child magnetic. */
export function Magnetic({ children, strength }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MEDIA.finePointer} and (prefers-reduced-motion: no-preference)`, () => {
        if (ref.current) return bindMagnetic(ref.current, strength);
      });
    },
    { scope: ref },
  );
  return (
    <span ref={ref} className="hw-magnetic" style={{ display: "inline-block" }}>
      {children}
    </span>
  );
}

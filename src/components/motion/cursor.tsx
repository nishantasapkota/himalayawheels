"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { CURSOR, EASE, MEDIA } from "@/lib/motion";

const INTERACTIVE = "a, button, [role='button'], label, select, summary, [data-cursor]";

/**
 * A ring that trails the pointer (gsap.quickTo), grows over links and buttons,
 * and shows a label over elements with data-cursor="View". The native cursor
 * stays visible, so precision and accessibility are unchanged. Fine pointers
 * only; never on touch or under reduced motion.
 */
export function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useGSAP(() => {
    const el = ring.current;
    const text = label.current;
    if (!el || !text) return;
    const mm = gsap.matchMedia();

    mm.add(`${MEDIA.finePointer} and (prefers-reduced-motion: no-preference)`, () => {
      const xTo = gsap.quickTo(el, "x", { duration: CURSOR.followDuration, ease: EASE.out });
      const yTo = gsap.quickTo(el, "y", { duration: CURSOR.followDuration, ease: EASE.out });
      let shown = false;
      let current: Element | null = null;

      const setState = (target: Element | null) => {
        if (target === current) return;
        current = target;
        const word = target?.closest<HTMLElement>("[data-cursor]")?.dataset.cursor ?? "";
        text.textContent = word;
        gsap.to(el, {
          scale: word ? CURSOR.labelScale : target ? CURSOR.hoverScale : 1,
          duration: 0.45,
          ease: EASE.out,
          overwrite: "auto",
        });
        el.classList.toggle("is-label", Boolean(word));
        el.classList.toggle("is-hover", Boolean(target) && !word);
      };

      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        if (!shown) {
          shown = true;
          gsap.set(el, { x: e.clientX, y: e.clientY });
          gsap.to(el, { autoAlpha: 1, duration: 0.3 });
        }
        xTo(e.clientX);
        yTo(e.clientY);
      };
      const onOver = (e: PointerEvent) => {
        const t = (e.target as Element | null)?.closest?.(INTERACTIVE) ?? null;
        setState(t);
      };
      const onLeaveWindow = () => {
        shown = false;
        gsap.to(el, { autoAlpha: 0, duration: 0.3 });
      };
      const onDown = () => gsap.to(el, { scale: "*=0.85", duration: 0.15, ease: EASE.out });
      const onUp = () => {
        const c = current;
        current = null;
        setState(c);
      };

      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerover", onOver, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeaveWindow);
      window.addEventListener("pointerdown", onDown);
      window.addEventListener("pointerup", onUp);

      return () => {
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerover", onOver);
        document.documentElement.removeEventListener("pointerleave", onLeaveWindow);
        window.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointerup", onUp);
        gsap.set(el, { autoAlpha: 0 });
      };
    });
  });

  return (
    <div ref={ring} className="hw-cursor" aria-hidden="true">
      <span ref={label} className="hw-cursor__label" />
    </div>
  );
}

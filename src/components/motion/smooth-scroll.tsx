"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { LENIS, MEDIA } from "@/lib/motion";

const LenisContext = createContext<Lenis | null>(null);

/** The active Lenis instance, or null under reduced motion / before mount. */
export function useLenis(): Lenis | null {
  return useContext(LenisContext);
}

function focusTarget(el: HTMLElement) {
  if (!el.hasAttribute("tabindex") && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
    el.setAttribute("tabindex", "-1");
  }
  el.focus({ preventScroll: true });
}

/**
 * Lenis smooth scroll driven by GSAP's ticker so ScrollTrigger and Lenis share
 * one frame. Same-page anchor links scroll through Lenis and move focus to the
 * target. Disabled under prefers-reduced-motion (native scroll is used).
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia(MEDIA.reduced);
    let instance: Lenis | null = null;
    let tick: ((time: number) => void) | null = null;

    const start = () => {
      instance = new Lenis({
        duration: LENIS.duration,
        easing: LENIS.easing,
        wheelMultiplier: LENIS.wheelMultiplier,
        autoRaf: false,
        // Elements that scroll on their own (menus, mobile media strip) keep native scroll.
        prevent: (node) => node.closest?.("[data-lenis-prevent], .nav__menu") !== null,
      });
      instance.on("scroll", ScrollTrigger.update);
      tick = (time: number) => instance?.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      setLenis(instance);
    };

    const stop = () => {
      if (tick) gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      instance?.destroy();
      instance = null;
      tick = null;
      setLenis(null);
    };

    if (!reduced.matches) start();
    const onChange = () => (reduced.matches ? stop() : start());
    reduced.addEventListener("change", onChange);

    // Same-page anchors: smooth through Lenis (or native under reduced motion), then focus.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#"]');
      if (!link || link.classList.contains("skip-link")) return;
      const id = decodeURIComponent(link.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      event.preventDefault();
      history.pushState(null, "", `#${id}`);
      const done = () => focusTarget(target);
      if (instance) {
        instance.scrollTo(target, { duration: LENIS.anchorDuration, onComplete: done });
      } else {
        target.scrollIntoView({ behavior: "auto", block: "start" });
        done();
      }
    };
    document.addEventListener("click", onClick);

    // Fonts and late images change heights: re-measure every trigger.
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh).catch(() => {});
    window.addEventListener("load", refresh);

    return () => {
      reduced.removeEventListener("change", onChange);
      document.removeEventListener("click", onClick);
      window.removeEventListener("load", refresh);
      stop();
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

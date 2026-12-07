"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { MARQUEE } from "@/lib/motion";
import { useLenis } from "./smooth-scroll";

/**
 * An infinite line of words. Scrolling down speeds it up, scrolling up
 * reverses it, and it eases back to its resting speed. Decorative only
 * (aria-hidden); it pauses off screen and stands still under reduced motion.
 */
export function Marquee({ items }: { items: string[] }) {
  const root = useRef<HTMLDivElement>(null);
  const lenis = useLenis();

  useGSAP(
    () => {
      const el = root.current;
      const track = el?.querySelector<HTMLElement>("[data-marquee-track]");
      if (!el || !track) return;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Two identical halves: moving by -50% lands exactly on the start.
        const loop = gsap.to(track, {
          xPercent: -50,
          duration: MARQUEE.loopDuration,
          ease: "none",
          repeat: -1,
        });

        let direction = 1;
        const onScroll = (instance: { velocity: number; direction: number }) => {
          if (instance.direction) direction = instance.direction > 0 ? 1 : -1;
          const boost = Math.min(MARQUEE.maxTimeScale, 1 + Math.abs(instance.velocity) * MARQUEE.velocityFactor);
          gsap.to(loop, { timeScale: direction * boost, duration: 0.25, overwrite: true });
          gsap.to(loop, { timeScale: direction, duration: 1.2, delay: 0.25, ease: "power2.out" });
        };
        lenis?.on("scroll", onScroll);

        const io = new IntersectionObserver(([entry]) => {
          if (entry?.isIntersecting) loop.resume();
          else loop.pause();
        });
        io.observe(el);

        return () => {
          lenis?.off("scroll", onScroll);
          io.disconnect();
        };
      });

    },
    { scope: root, dependencies: [lenis], revertOnUpdate: true },
  );

  const row = (
    <>
      {items.map((item) => (
        <span key={item} className="hw-marquee__item">
          {item}
          <span className="mark" data-mark="dots" />
        </span>
      ))}
    </>
  );

  return (
    <div ref={root} className="hw-marquee" aria-hidden="true">
      <div className="hw-marquee__track" data-marquee-track="">
        <div className="hw-marquee__half">{row}</div>
        <div className="hw-marquee__half">{row}</div>
      </div>
    </div>
  );
}

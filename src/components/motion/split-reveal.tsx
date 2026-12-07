"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import { gsap, SplitText, useGSAP } from "@/lib/gsap";
import { DURATION, EASE, MEDIA, SCROLL_TRIGGER, STAGGER } from "@/lib/motion";

type SplitType = "lines" | "words" | "chars";

interface SplitRevealProps {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  id?: string;
  /** What to split into; each piece rises out of its own overflow mask. */
  type?: SplitType;
  /** Play on scroll (default) or immediately on mount. */
  trigger?: "scroll" | "mount";
  /** Tie the reveal to scroll progress instead of playing once. */
  scrub?: boolean;
  delay?: number;
}

/**
 * Text that rises line by line (or word / char) from a mask. The real text
 * stays in the DOM: SplitText puts an aria-label on the parent and hides the
 * pieces from assistive tech. Re-splits on resize and font load (autoSplit).
 * Under reduced motion the element just fades in.
 */
export function SplitReveal({
  as: Tag = "div",
  children,
  className,
  id,
  type = "lines",
  trigger = "scroll",
  scrub = false,
  delay = 0,
}: SplitRevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();

      mm.add(MEDIA.reduced, () => {
        gsap.from(el, {
          autoAlpha: 0,
          duration: DURATION.reducedFade,
          scrollTrigger: trigger === "scroll" ? { trigger: el, start: SCROLL_TRIGGER.revealStart } : undefined,
        });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const stagger = type === "chars" ? STAGGER.chars : type === "words" ? STAGGER.words : STAGGER.lines;
        const split = SplitText.create(el, {
          type: type === "lines" ? "lines" : `lines,${type}`,
          mask: type,
          aria: "auto",
        });
        const pieces = split[type];
        gsap.from(pieces, {
          yPercent: 110,
          duration: DURATION.headline,
          ease: EASE.expo,
          stagger,
          delay,
          scrollTrigger:
            trigger === "scroll"
              ? {
                  trigger: el,
                  start: scrub ? "top 95%" : SCROLL_TRIGGER.revealStart,
                  end: scrub ? "top 45%" : undefined,
                  scrub: scrub ? SCROLL_TRIGGER.scrub : false,
                  toggleActions: scrub ? undefined : "play none none none",
                }
              : undefined,
        });
        return () => split.revert();
      });
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} className={className} id={id}>
      {children}
    </Tag>
  );
}

"use client";

import { gsap, ScrollTrigger } from "@/lib/gsap";
import {
  DISTANCE,
  DURATION,
  EASE,
  IMAGE_REVEAL,
  MEDIA,
  PARALLAX,
  SCROLL_TRIGGER,
  STAGGER,
} from "@/lib/motion";
import { SplitText, useGSAP } from "@/lib/gsap";
import type { RefObject } from "react";

/**
 * Declarative scroll reveals, applied inside `scope` (or the whole document):
 *
 *   [data-reveal="lines"]   headings: lines rise from masks
 *   [data-reveal="fade"]    paragraphs, links, buttons: fade and rise
 *   [data-reveal="stagger"] container: its direct children fade and rise in turn
 *   [data-reveal="image"]   media wrapper: clip opens upward, inner img 1.2 → 1
 *   [data-parallax="8"]     media wrapper: inner img drifts by that yPercent (scrubbed)
 *
 * Under reduced motion every reveal becomes a short opacity fade and parallax is off.
 */
export function createScrollReveals(scope: ParentNode = document): () => void {
  const q = <T extends Element>(sel: string) => Array.from(scope.querySelectorAll<T>(sel));
  const mm = gsap.matchMedia();

  mm.add(MEDIA.reduced, () => {
    q<HTMLElement>("[data-reveal]").forEach((el) => {
      gsap.from(el, {
        autoAlpha: 0,
        duration: DURATION.reducedFade,
        ease: "none",
        scrollTrigger: { trigger: el, start: SCROLL_TRIGGER.revealStart, toggleActions: "play none none none" },
      });
    });
  });

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const splits: SplitText[] = [];

    q<HTMLElement>('[data-reveal="lines"]').forEach((el) => {
      const split = SplitText.create(el, {
        type: "lines",
        mask: "lines",
        aria: "auto",
      });
      splits.push(split);
      gsap.from(split.lines, {
        yPercent: 110,
        duration: DURATION.headline,
        ease: EASE.expo,
        stagger: STAGGER.lines,
        scrollTrigger: { trigger: el, start: SCROLL_TRIGGER.revealStart, toggleActions: "play none none none" },
      });
    });

    q<HTMLElement>('[data-reveal="fade"]').forEach((el) => {
      gsap.from(el, {
        autoAlpha: 0,
        y: DISTANCE.rise,
        duration: DURATION.reveal,
        ease: EASE.out,
        delay: Number(el.dataset.revealDelay ?? 0),
        scrollTrigger: { trigger: el, start: SCROLL_TRIGGER.revealStart, toggleActions: "play none none none" },
      });
    });

    q<HTMLElement>('[data-reveal="stagger"]').forEach((el) => {
      const children = Array.from(el.children);
      if (!children.length) return;
      gsap.from(children, {
        autoAlpha: 0,
        y: DISTANCE.rise,
        duration: DURATION.reveal,
        ease: EASE.out,
        stagger: Number(el.dataset.stagger ?? STAGGER.cards),
        scrollTrigger: { trigger: el, start: SCROLL_TRIGGER.revealStart, toggleActions: "play none none none" },
        clearProps: "transform,opacity,visibility",
      });
    });

    q<HTMLElement>('[data-reveal="image"]').forEach((el) => {
      const imgs = el.querySelectorAll("img");
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: SCROLL_TRIGGER.revealStart, toggleActions: "play none none none" },
      });
      tl.fromTo(
        el,
        { clipPath: IMAGE_REVEAL.fromClip },
        { clipPath: IMAGE_REVEAL.toClip, duration: DURATION.image, ease: EASE.inOut },
      );
      // Images that also parallax keep their overscale; the rest settle to 1 and
      // hand transform back to CSS (so hover zoom keeps working).
      if (!el.hasAttribute("data-parallax")) {
        tl.from(
          imgs,
          { scale: IMAGE_REVEAL.fromScale, duration: DURATION.image + 0.2, ease: EASE.expo, clearProps: "transform" },
          0,
        );
      }
    });

    q<HTMLElement>("[data-parallax]").forEach((el) => {
      const amount = Number(el.dataset.parallax) || PARALLAX.image;
      const imgs = el.querySelectorAll("img");
      gsap.set(imgs, { scale: PARALLAX.overscale });
      gsap.fromTo(
        imgs,
        { yPercent: -amount / 2 },
        {
          yPercent: amount / 2,
          ease: "none",
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: SCROLL_TRIGGER.scrub },
        },
      );
    });

    return () => splits.forEach((s) => s.revert());
  });

  return () => mm.revert();
}

/** Hook form: runs the reveals inside `scope` and cleans up on unmount via useGSAP. */
export function useScrollReveal(scope?: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      createScrollReveals(scope?.current ?? document);
      ScrollTrigger.refresh();
    },
    scope ? { scope } : undefined,
  );
}

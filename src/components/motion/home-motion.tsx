"use client";

import { gsap, ScrollTrigger, SplitText, useGSAP } from "@/lib/gsap";
import {
  DISTANCE,
  DURATION,
  EASE,
  IMAGE_REVEAL,
  MEDIA,
  NAV,
  PARALLAX,
  SCROLL_TRIGGER,
  STAGGER,
  TILT,
  onIntroDone,
} from "@/lib/motion";
import { createScrollReveals } from "./use-scroll-reveal";

const HERO_BG_LAYERS =
  ".hw-hero__depth--far .hw-hero__bg, .hw-hero__depth--mid .hw-hero__bg, .hw-hero__depth--near .hw-hero__bg, .hw-hero__clouds--back, .hw-hero__clouds--front, .hw-hero__scrim";

const HERO_ITEMS =
  ".hero__lead, .hero .btn-row > *, .hw-hero__meta, .hw-hero-card, .hw-hero-pin, .hw-hero__motion-toggle, .hw-hero__dock";

/* ------------------------------------------------------------------ hero */
function heroEntrance(): () => void {
  const hero = document.querySelector<HTMLElement>(".hero");
  const h1 = hero?.querySelector<HTMLElement>("h1");
  const html = document.documentElement;
  if (!hero || !h1) {
    html.setAttribute("data-hw-ready", "1");
    return () => {};
  }
  const mm = gsap.matchMedia();

  // Apple reduced-motion rule: gentle cross-fade only, no slides or scale
  mm.add(MEDIA.reduced, () => {
    html.setAttribute("data-hw-ready", "1");
    gsap.from([...hero.querySelectorAll(HERO_BG_LAYERS), h1, ...hero.querySelectorAll(HERO_ITEMS)], {
      autoAlpha: 0,
      duration: DURATION.reducedFade,
      ease: "power2.out",
      clearProps: "opacity,visibility",
    });
  });

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const split = SplitText.create(h1, { type: "lines", mask: "lines", aria: "auto" });
    const nav = document.querySelector<HTMLElement>("header.nav.nav--over-hero");
    const farImg = hero.querySelector<HTMLElement>(".hw-hero__depth--far .hw-hero__bg");
    const cloudsBack = hero.querySelector<HTMLElement>(".hw-hero__clouds--back");
    const midImg = hero.querySelector<HTMLElement>(".hw-hero__depth--mid .hw-hero__bg");
    const cloudsFront = hero.querySelector<HTMLElement>(".hw-hero__clouds--front");
    const nearImg = hero.querySelector<HTMLElement>(".hw-hero__depth--near .hw-hero__bg");
    const scrim = hero.querySelector<HTMLElement>(".hw-hero__scrim");
    const card = hero.querySelector<HTMLElement>(".hw-hero-card");
    const pins = hero.querySelectorAll<HTMLElement>(".hw-hero-pin");
    const meta = hero.querySelector<HTMLElement>(".hw-hero__meta");
    const motionToggle = hero.querySelector<HTMLElement>(".hw-hero__motion-toggle");

    // Critically damped, zero-overshoot two-act choreography:
    // Act 1 (0.00s - 0.90s): 5 Himalayan depth planes stack back-to-front
    // Act 2 (0.72s - 1.45s): Typography & translucent glass controls materialize over the settled scene
    const tl = gsap.timeline({ paused: true, defaults: { ease: EASE.out } });

    if (farImg) {
      tl.fromTo(
        farImg,
        { autoAlpha: 0, scale: 1.09 },
        { autoAlpha: 1, scale: 1, duration: 0.9, ease: EASE.expo, clearProps: "transform" },
        0,
      );
    }
    if (cloudsBack) {
      tl.fromTo(
        cloudsBack,
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 0.56, y: 0, duration: 0.75, ease: EASE.out, clearProps: "transform,opacity" },
        0.14,
      );
    }
    if (midImg) {
      tl.fromTo(
        midImg,
        { autoAlpha: 0, yPercent: 7, scale: 1.05 },
        { autoAlpha: 1, yPercent: 0, scale: 1, duration: 0.88, ease: EASE.expo, clearProps: "transform" },
        0.22,
      );
    }
    if (cloudsFront) {
      tl.fromTo(
        cloudsFront,
        { autoAlpha: 0, y: 10 },
        { autoAlpha: 0.52, y: 0, duration: 0.7, ease: EASE.out, clearProps: "transform,opacity" },
        0.34,
      );
    }
    if (nearImg) {
      tl.fromTo(
        nearImg,
        { autoAlpha: 0, yPercent: 11, scale: 1.07 },
        { autoAlpha: 1, yPercent: 0, scale: 1, duration: 0.92, ease: EASE.expo, clearProps: "transform" },
        0.38,
      );
    }
    if (scrim) {
      tl.fromTo(scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.65, ease: "power2.out" }, 0.48);
    }

    // Act 2: Navigation, editorial headline, and glass surfaces materialize once landscape lands
    if (nav) {
      tl.from(nav, { autoAlpha: 0, y: -12, duration: 0.58, clearProps: "transform" }, 0.72);
    }
    tl.from(split.lines, { yPercent: 108, duration: 0.88, ease: EASE.expo, stagger: 0.07 }, 0.78)
      .from(".hero__lead", { autoAlpha: 0, y: 16, duration: 0.68 }, 0.96)
      .from(".hero .btn-row > *", { autoAlpha: 0, y: 14, duration: 0.6, stagger: 0.06, clearProps: "transform" }, 1.04);

    if (meta) {
      tl.from(meta, { autoAlpha: 0, y: 10, duration: 0.55 }, 1.12);
    }
    if (card) {
      tl.from(card, { autoAlpha: 0, y: 18, scale: 0.975, duration: 0.68, clearProps: "transform" }, 1.08);
    }
    tl.from(".hw-hero__dock", { autoAlpha: 0, y: 20, scale: 0.985, duration: 0.72, clearProps: "transform" }, 1.1);
    if (pins.length > 0) {
      tl.from(pins, { autoAlpha: 0, scale: 0.78, duration: 0.5, stagger: 0.08, clearProps: "transform" }, 1.2);
    }
    if (motionToggle) {
      tl.from(motionToggle, { autoAlpha: 0, scale: 0.85, duration: 0.45, clearProps: "transform" }, 1.24);
    }

    // GSAP now holds the hidden state; the CSS guard can go.
    html.setAttribute("data-hw-ready", "1");

    // Ensure every hero layer image is decoded off-screen before frame 1 plays (even when preloader is skipped)
    let cancelled = false;
    const heroImgs = Array.from(hero.querySelectorAll<HTMLImageElement>(".hw-hero__bg, .hw-hero__cloud-img"));
    const waitDecoded = () =>
      Promise.race([
        Promise.all(
          heroImgs.map((img) => {
            if (img.complete && img.naturalWidth > 0) {
              return typeof img.decode === "function" ? img.decode().catch(() => {}) : Promise.resolve();
            }
            return new Promise<void>((resolve) => {
              const done = () => {
                if (typeof img.decode === "function") img.decode().then(() => resolve()).catch(() => resolve());
                else resolve();
              };
              img.addEventListener("load", done, { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
            });
          }),
        ),
        new Promise<void>((resolve) => setTimeout(resolve, 650)),
      ]);

    const stop = onIntroDone(() => {
      waitDecoded().then(() => {
        if (!cancelled) tl.play();
      });
    });

    return () => {
      cancelled = true;
      stop();
      split.revert();
    };
  });

  return () => mm.revert();
}

/* ------------------------------------------------------------------ nav */
function navBehaviour(): () => void {
  const nav = document.querySelector<HTMLElement>("header.nav");
  if (!nav) return () => {};
  const reduced = window.matchMedia(MEDIA.reduced);
  const st = ScrollTrigger.create({
    start: 0,
    end: "max",
    onUpdate: (self) => {
      const y = self.scroll();
      nav.classList.toggle("is-solid", y > NAV.solidAfter);
      const busy = nav.matches(":focus-within, .is-open, .m-menu-open, :hover");
      const hide = !reduced.matches && self.direction === 1 && y > NAV.hideAfter && !busy;
      if (hide) nav.classList.add("is-hidden");
      else if (self.direction === -1 || y <= NAV.hideAfter) nav.classList.remove("is-hidden");
    },
  });
  const show = () => nav.classList.remove("is-hidden");
  nav.addEventListener("focusin", show);
  return () => {
    st.kill();
    nav.removeEventListener("focusin", show);
    nav.classList.remove("is-hidden", "is-solid");
  };
}

/* ------------------------------------------------------------------ statement */
function statementHighlight(): () => void {
  const text = document.querySelector<HTMLElement>(".hw-statement__text");
  if (!text) return () => {};
  const mm = gsap.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const split = SplitText.create(text, { type: "words", aria: "auto" });
    gsap.fromTo(
      split.words,
      { opacity: 0.16 },
      {
        opacity: 1,
        ease: "none",
        stagger: 0.1,
        scrollTrigger: { trigger: text, start: "top 80%", end: "bottom 50%", scrub: true },
      },
    );
    return () => split.revert();
  });
  return () => mm.revert();
}

/* ------------------------------------------------------------------ tours: pinned horizontal track */
function toursHorizontal(): () => void {
  const section = document.querySelector<HTMLElement>("#tours");
  const track = section?.querySelector<HTMLElement>("[data-hscroll-track]");
  const bar = section?.querySelector<HTMLElement>("[data-hscroll-progress]");
  if (!section || !track) return () => {};

  const bgs = gsap.utils.toArray<HTMLElement>("[data-tour-bg]", section);
  const tiles = gsap.utils.toArray<HTMLElement>(".tile", track);
  let scrollIndex = 0;
  let hoverIndex: number | null = null;

  const syncBg = () => {
    const active = hoverIndex ?? scrollIndex;
    bgs.forEach((bg, idx) => {
      bg.classList.toggle("is-active", idx === active);
    });
  };

  const tileCleanups = tiles.map((tile, idx) => {
    if (idx >= bgs.length) return () => {};
    const onEnter = () => {
      hoverIndex = idx;
      syncBg();
    };
    const onLeave = () => {
      hoverIndex = null;
      syncBg();
    };
    tile.addEventListener("pointerenter", onEnter);
    tile.addEventListener("pointerleave", onLeave);
    tile.addEventListener("focusin", onEnter);
    tile.addEventListener("focusout", onLeave);
    return () => {
      tile.removeEventListener("pointerenter", onEnter);
      tile.removeEventListener("pointerleave", onLeave);
      tile.removeEventListener("focusin", onEnter);
      tile.removeEventListener("focusout", onLeave);
    };
  });

  const mm = gsap.matchMedia();

  mm.add(MEDIA.desktop, () => {
    section.classList.add("is-hscroll");
    const distance = () => Math.max(0, track.scrollWidth - (track.parentElement?.clientWidth ?? 0));

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: "top top",
        end: () => `+=${distance()}`,
        pin: true,
        scrub: SCROLL_TRIGGER.scrub,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (bgs.length <= 1) return;
          const nextIdx = Math.min(bgs.length - 1, Math.floor(self.progress * bgs.length));
          if (nextIdx !== scrollIndex) {
            scrollIndex = nextIdx;
            syncBg();
          }
        },
      },
    });
    tl.to(track, { x: () => -distance(), ease: "none" }, 0);
    if (bar) tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: "none" }, 0);

    return () => section.classList.remove("is-hscroll");
  });

  return () => {
    tileCleanups.forEach((fn) => fn());
    mm.revert();
  };
}

/* ------------------------------------------------------------------ how: pinned chapters */
function howChapters(): () => void {
  const section = document.querySelector<HTMLElement>("#how");
  if (!section) return () => {};
  const steps = gsap.utils.toArray<HTMLElement>(".hw-how__step", section);
  const figures = gsap.utils.toArray<HTMLElement>(".hw-how__visual", section);
  const bar = section.querySelector<HTMLElement>("[data-how-progress]");
  if (steps.length < 2 || figures.length !== steps.length) return () => {};
  const mm = gsap.matchMedia();

  mm.add(MEDIA.desktop, () => {
    section.classList.add("is-pinned");
    gsap.set(steps.slice(1), { opacity: 0.28 });
    gsap.set(figures.slice(1), { clipPath: IMAGE_REVEAL.fromClip });
    steps[0]?.classList.add("is-on");

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: section,
        start: "top top",
        end: () => `+=${(steps.length - 1) * window.innerHeight * 0.9}`,
        pin: true,
        scrub: SCROLL_TRIGGER.scrub,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const i = Math.round(self.progress * (steps.length - 1));
          steps.forEach((s, n) => s.classList.toggle("is-on", n === i));
        },
      },
    });

    for (let i = 1; i < steps.length; i += 1) {
      const at = i - 1;
      const img = figures[i]?.querySelector("img");
      const prevImg = figures[i - 1]?.querySelector("img");
      tl.to(steps[i - 1]!, { opacity: 0.28, duration: 0.5 }, at)
        .to(steps[i]!, { opacity: 1, duration: 0.5 }, at)
        .to(figures[i]!, { clipPath: IMAGE_REVEAL.toClip, duration: 1, ease: "power2.inOut" }, at);
      if (img) tl.fromTo(img, { scale: IMAGE_REVEAL.fromScale }, { scale: 1, duration: 1 }, at);
      if (prevImg) tl.to(prevImg, { scale: 1.08, duration: 1 }, at);
    }
    if (bar) tl.fromTo(bar, { scaleY: 1 / steps.length }, { scaleY: 1, duration: steps.length - 1 }, 0);

    return () => {
      section.classList.remove("is-pinned");
      steps.forEach((s) => s.classList.remove("is-on"));
    };
  });

  return () => mm.revert();
}

/* ------------------------------------------------------------------ card tilt */
function cardTilt(): () => void {
  const mm = gsap.matchMedia();
  mm.add(`${MEDIA.finePointer} and (prefers-reduced-motion: no-preference)`, () => {
    const cleanups = gsap.utils.toArray<HTMLElement>("[data-tilt]").map((card) => {
      const media = card.querySelector<HTMLElement>(".tile__media");
      if (!media) return () => {};
      gsap.set(media, { transformPerspective: 900 });
      const rx = gsap.quickTo(media, "rotationX", { duration: TILT.duration, ease: EASE.out });
      const ry = gsap.quickTo(media, "rotationY", { duration: TILT.duration, ease: EASE.out });
      const onMove = (e: PointerEvent) => {
        const r = media.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        ry(px * TILT.maxDeg * 2);
        rx(-py * TILT.maxDeg * 2);
      };
      const onLeave = () => {
        rx(0);
        ry(0);
      };
      card.addEventListener("pointermove", onMove);
      card.addEventListener("pointerleave", onLeave);
      return () => {
        card.removeEventListener("pointermove", onMove);
        card.removeEventListener("pointerleave", onLeave);
      };
    });
    return () => cleanups.forEach((fn) => fn());
  });
  return () => mm.revert();
}

/**
 * All home-page section motion. Rendered once at the end of the page; the
 * page itself stays a server component and only carries data-* hooks.
 * Pins are created before the reveals below them, then triggers are sorted
 * and refreshed so every start position accounts for pin spacing.
 */
export function HomeMotion() {
  useGSAP(() => {
    heroEntrance();
    const cleanupNav = navBehaviour();
    statementHighlight();
    toursHorizontal();
    howChapters();
    createScrollReveals(document);
    cardTilt();
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    return cleanupNav;
  });
  return null;
}

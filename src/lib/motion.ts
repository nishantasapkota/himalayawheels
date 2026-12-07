/**
 * Every tunable motion value for the home page lives here.
 * Durations are in seconds (GSAP), distances in px unless noted.
 */

export const EASE = {
  /** Default reveal: fast start, long settle. */
  out: "power3.out",
  /** Hero headline and big type: a heavier, longer settle. */
  expo: "expo.out",
  /** Curtains, preloader exit: symmetric and weighty. */
  inOut: "power4.inOut",
  /** CSS equivalent of the curtain curve, for CSS transitions. */
  cssCurtain: "cubic-bezier(0.76, 0, 0.24, 1)",
  /** CSS equivalent of power3.out, for hover transitions. */
  cssOut: "cubic-bezier(0.23, 1, 0.32, 1)",
} as const;

export const DURATION = {
  reveal: 1.0,
  headline: 1.2,
  image: 1.4,
  fade: 0.8,
  curtain: 1.0,
  /** Reduced-motion fallback: opacity only. */
  reducedFade: 0.4,
} as const;

export const STAGGER = {
  lines: 0.08,
  words: 0.05,
  chars: 0.025,
  cards: 0.12,
  rows: 0.06,
  faq: 0.05,
} as const;

export const DISTANCE = {
  /** Fade-and-rise offset for paragraphs, buttons, cards. */
  rise: 32,
  /** Hero subtext / CTA rise. */
  heroRise: 24,
} as const;

export const IMAGE_REVEAL = {
  /** Image starts zoomed and settles to 1 inside its mask. */
  fromScale: 1.2,
  /** Clip starts closed from the bottom edge. */
  fromClip: "inset(100% 0% 0% 0%)",
  toClip: "inset(0% 0% 0% 0%)",
} as const;

export const PARALLAX = {
  /** yPercent travel of the image inside its mask across the viewport. */
  image: 8,
  /** The hero's floating card moves further for depth. */
  heroCard: -24,
  /** Images get scaled up so parallax never reveals an edge. */
  overscale: 1.16,
} as const;

export const SCROLL_TRIGGER = {
  /** Where a reveal fires: element top hits 85% of the viewport. */
  revealStart: "top 85%",
  /** Scrub smoothing (seconds of lag) for parallax and pins. */
  scrub: 0.6,
} as const;

export const LENIS = {
  duration: 1.15,
  /** Expo-out curve for wheel smoothing. */
  easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  wheelMultiplier: 1,
  anchorDuration: 1.4,
} as const;

export const PRELOADER = {
  /** Minimum time the counter runs, even on a warm cache. */
  minDuration: 1.1,
  /** Hard cap: never hold the visitor longer than this. */
  maxWait: 2.4,
  sessionKey: "hw-intro",
} as const;

export const MARQUEE = {
  /** Seconds for one full loop at rest. */
  loopDuration: 28,
  /** How much Lenis velocity adds to the playback rate. */
  velocityFactor: 0.12,
  maxTimeScale: 5,
} as const;

export const CURSOR = {
  size: 36,
  /** Follow lag of the ring. */
  followDuration: 0.5,
  hoverScale: 1.6,
  labelScale: 2.6,
} as const;

export const MAGNETIC = {
  /** Fraction of the pointer offset the element follows. */
  strength: 0.3,
  /** Text inside follows a little more for depth. */
  innerStrength: 0.12,
  returnDuration: 0.7,
} as const;

export const NAV = {
  /** Scroll distance before the bar is allowed to hide. */
  hideAfter: 160,
  /** Scroll distance before the bar gets its solid background. */
  solidAfter: 24,
} as const;

export const TILT = {
  maxDeg: 3,
  duration: 0.6,
} as const;

/** Breakpoints shared by gsap.matchMedia. */
export const MEDIA = {
  desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
  mobile: "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
  reduced: "(prefers-reduced-motion: reduce)",
  finePointer: "(hover: hover) and (pointer: fine)",
} as const;

export const INTRO_EVENT = "hw:intro-done";

export function isIntroSeen(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia(MEDIA.reduced).matches) return true;
  const attr = document.documentElement.getAttribute("data-hw-intro");
  if (attr === "seen" || attr === "done") return true;
  try {
    return Boolean(sessionStorage.getItem(PRELOADER.sessionKey));
  } catch {
    return false;
  }
}

/** Runs `cb` once the preloader has lifted (or immediately if it was skipped). */
export function onIntroDone(cb: () => void): () => void {
  if (isIntroSeen()) {
    cb();
    return () => {};
  }
  const handler = () => cb();
  window.addEventListener(INTRO_EVENT, handler, { once: true });
  return () => window.removeEventListener(INTRO_EVENT, handler);
}

import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Newsreader } from "next/font/google";
import type { ReactNode } from "react";
import { Cursor } from "@/components/motion/cursor";
import { MagneticField } from "@/components/motion/magnetic";
import { Preloader } from "@/components/motion/preloader";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import Script from "next/script";
import "@/components/motion/motion.css";
import { publicEnv } from "@/config/public-env";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-newsreader",
  display: "swap",
});

const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-hanken",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: "Himalaya Wheels: Private cars with drivers across Nepal",
  description:
    "Ten chauffeur-driven vehicles, fixed-rate Nepal airport pickups from AUD $30, and multi-day 4WD tours booked in AUD on Nepal Time.",
  openGraph: {
    type: "website",
    locale: "en_AU",
    siteName: "Himalaya Wheels",
    title: "Himalaya Wheels: Private cars with drivers across Nepal",
    description:
      "Ten chauffeur-driven vehicles, fixed-rate Nepal airport pickups from AUD $30, and multi-day 4WD tours billed in AUD.",
    images: [{ url: "/share.jpg" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Himalaya Wheels: Private cars with drivers across Nepal",
    description:
      "Ten chauffeur-driven vehicles, fixed-rate Nepal airport pickups from AUD $30, and multi-day 4WD tours billed in AUD.",
    images: ["/share.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const DEAL_CSS = `:root {
  --p-bg: #ffffff; --p-surface: #f4f4f2; --p-ink: #1f2b4d; --p-muted: #646b81;
  --p-accent: #3d8fce; --p-accent-ink: #ffffff; --p-action: #3d8fce; --p-action-ink: #ffffff;
  --p-inv-bg: #05070a; --p-inv-surface: #111417; --p-inv-ink: #ffffff; --p-inv-muted: #939597;
  --p-inv-accent: #52a3db; --p-inv-accent-ink: #08131f; --p-inv-action: #52a3db; --p-inv-action-ink: #08131f;
  --font-display: var(--font-newsreader), "Newsreader", Georgia, serif;
  --font-text: var(--font-hanken), "Hanken Grotesk", system-ui, sans-serif;
  --display-weight: 400;
  --display-tracking: -0.018em;
  --display-tracking-xl: -0.025em;
  --ly-scale: 1.06;
  --hw-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}
:focus-visible { outline-color: var(--ink); }
.nav__logo img { height: 48px; width: auto; display: block; }
@media (max-width: 639px) { .nav__logo img { height: 38px; } }

/* Floating transparent-to-solid header over the full-bleed Himalayan hero */
header.nav.nav--over-hero:not(.is-solid):not(.is-open) {
  background: linear-gradient(180deg, rgba(7, 14, 26, 0.56) 0%, rgba(7, 14, 26, 0.14) 100%);
  border-bottom-color: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #ffffff;
}
header.nav.nav--over-hero:not(.is-solid):not(.is-open) .nav__logo {
  background: rgba(255, 255, 255, 0.94);
  padding: 4px 12px;
  border-radius: 10px;
  box-shadow: 0 4px 18px rgba(4, 10, 20, 0.22);
  transition: background-color 240ms var(--hw-ease-out);
}
header.nav.nav--over-hero:not(.is-solid):not(.is-open) .nav__logo img {
  height: 36px;
}
header.nav.nav--over-hero:not(.is-solid):not(.is-open) .nav__link,
header.nav.nav--over-hero:not(.is-solid):not(.is-open) .nav__toggle {
  color: rgba(255, 255, 255, 0.94);
}
header.nav.nav--over-hero:not(.is-solid):not(.is-open) .nav__link:hover {
  color: #ffffff;
}
header.nav.nav--over-hero:not(.is-solid):not(.is-open) .nav__actions .btn--primary {
  background: #ffffff;
  color: #141d30;
  border-color: #ffffff;
  border-radius: 999px;
  padding-inline: 20px;
}
header.nav.nav--over-hero:not(.is-solid):not(.is-open) .nav__actions .btn--primary:hover {
  background: #e6f2fc;
  border-color: #e6f2fc;
}
header.nav.nav--over-hero .nav__menu {
  color: var(--p-ink);
}

/* Full-bleed Himalayan scenic hero */
main > .hero.hw-hero {
  position: relative;
  isolation: isolate;
  overflow: clip;
  min-height: 100svh;
  height: auto;
  display: flex;
  align-items: stretch;
  padding-top: calc(var(--nav, 72px) + clamp(24px, 3.6vh, 44px));
  padding-bottom: clamp(20px, 3vh, 34px);
  color: #ffffff;
  background: #0b1422;
}
.hw-hero__backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  background: #0b1422;
}
.hw-hero__depth {
  position: absolute;
  inset: 0;
}
.hw-hero__depth--far {
  z-index: 1;
}
.hw-hero__depth--clouds-far {
  z-index: 2;
  pointer-events: none;
}
.hw-hero__depth--mid {
  z-index: 3;
  pointer-events: none;
}
.hw-hero__depth--clouds-near {
  z-index: 4;
  pointer-events: none;
}
.hw-hero__depth--near {
  z-index: 5;
  pointer-events: none;
}
.hw-hero__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  object-fit: cover;
  object-position: 62% 44%;
  display: block;
}
/* Thick photorealistic volumetric clouds rolling seamlessly BETWEEN the mountain depth planes
   (compositor-only translate3d; no mask-image pass needed because hero-layer-clouds.webp has soft alpha margins) */
.hw-hero__clouds {
  position: absolute;
  left: 0;
  right: 0;
  overflow: hidden;
  pointer-events: none;
}
.hw-hero__clouds--back {
  top: 14%;
  height: 62%;
  opacity: 0.56;
}
.hw-hero__clouds--front {
  top: 34%;
  height: 50%;
  opacity: 0.52;
}
.hw-hero__clouds-track {
  display: flex;
  width: 200%;
  height: 100%;
  will-change: transform;
  transform: translate3d(0, 0, 0);
}
.hw-hero__clouds--back .hw-hero__clouds-track {
  animation: hwCloudDrift 240s linear infinite;
}
.hw-hero__clouds--front .hw-hero__clouds-track {
  animation: hwCloudDrift 175s linear infinite reverse;
}
.hw-hero__cloud-img {
  flex: 0 0 50%;
  width: 50%;
  height: 100%;
  max-width: none;
  object-fit: fill;
  display: block;
}
.hw-hero__cloud-img--flip {
  transform: scaleX(-1);
}
.hw-hero__backdrop.is-paused .hw-hero__clouds-track {
  animation-play-state: paused !important;
}
@keyframes hwCloudDrift {
  0% { transform: translate3d(0%, 0, 0); }
  100% { transform: translate3d(-50%, 0, 0); }
}
/* Quiet circular pause/play toggle for ambient background motion */
.hw-hero__motion-toggle {
  position: absolute;
  top: calc(var(--nav, 72px) + 16px);
  right: max(20px, calc((100% - var(--container, 1320px)) / 2));
  z-index: 7;
  width: 30px;
  height: 30px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(8, 16, 28, 0.44);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: rgba(255, 255, 255, 0.88);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 180ms var(--hw-ease-out), border-color 180ms var(--hw-ease-out), color 180ms var(--hw-ease-out);
}
.hw-hero__motion-toggle:hover {
  background: rgba(8, 16, 28, 0.72);
  border-color: rgba(143, 208, 255, 0.6);
  color: #ffffff;
}
@media (prefers-reduced-motion: reduce) {
  .hw-hero__clouds-track {
    animation: none !important;
    transform: none !important;
  }
  .hw-hero__depth {
    transform: none !important;
  }
  .hw-hero__motion-toggle {
    display: none;
  }
}
@media (prefers-reduced-transparency: reduce) {
  .hw-hero .hw-widget,
  .hw-hero-card__surface,
  .hw-hero-pin__label {
    background: #0b1422;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}
.hw-hero__cta-primary:active,
.hw-hero__cta-ghost:active,
.hw-hero-card__trigger:active,
.hw-hero__motion-toggle:active {
  transform: scale(0.97);
  transition: transform 100ms ease-out;
}
.hw-hero__scrim {
  position: absolute;
  inset: 0;
  z-index: 6;
  background:
    linear-gradient(98deg, rgba(6, 13, 24, 0.74) 0%, rgba(6, 13, 24, 0.44) 36%, rgba(6, 13, 24, 0.08) 64%, rgba(6, 13, 24, 0.16) 100%),
    linear-gradient(180deg, rgba(6, 13, 24, 0.42) 0%, rgba(6, 13, 24, 0.02) 22%, rgba(6, 13, 24, 0.14) 64%, rgba(6, 13, 24, 0.78) 100%);
  pointer-events: none;
}

/* Minimal interactive landscape beacons: tiny glass dots at rest, reveal label on hover/focus */
.hw-hero__pins {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
}
.hw-hero-pin {
  position: absolute;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}
.hw-hero-pin__dot {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: rgba(8, 16, 28, 0.44);
  border: 1px solid rgba(255, 255, 255, 0.42);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  flex: none;
  transition: transform 200ms var(--hw-ease-out), border-color 200ms var(--hw-ease-out), background-color 200ms var(--hw-ease-out);
}
.hw-hero-pin__dot::after {
  content: "";
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #8fd0ff;
  box-shadow: 0 0 0 3px rgba(143, 208, 255, 0.28);
}
.hw-hero-pin__label {
  margin-left: 8px;
  padding: 6px 13px;
  border-radius: 999px;
  background: rgba(8, 16, 28, 0.76);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: #ffffff;
  font-family: var(--font-text);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  opacity: 0;
  transform: translateX(-6px) scale(0.96);
  pointer-events: none;
  transition: opacity 200ms var(--hw-ease-out), transform 200ms var(--hw-ease-out);
  box-shadow: 0 10px 26px rgba(4, 10, 20, 0.34);
}
.hw-hero-pin:hover .hw-hero-pin__dot,
.hw-hero-pin:focus-visible .hw-hero-pin__dot {
  transform: scale(1.08);
  border-color: #8fd0ff;
  background: rgba(8, 16, 28, 0.68);
}
.hw-hero-pin:hover .hw-hero-pin__label,
.hw-hero-pin:focus-visible .hw-hero-pin__label {
  opacity: 1;
  transform: translateX(0) scale(1);
}
.hw-hero-pin--peaks {
  top: 18%;
  left: 65%;
  flex-direction: row-reverse;
}
.hw-hero-pin--peaks .hw-hero-pin__label {
  margin-left: 0;
  margin-right: 8px;
  transform: translateX(6px) scale(0.96);
}
.hw-hero-pin--peaks:hover .hw-hero-pin__label,
.hw-hero-pin--peaks:focus-visible .hw-hero-pin__label {
  transform: translateX(0) scale(1);
}
.hw-hero-pin--road {
  top: 52%;
  left: 52%;
}
@media (max-width: 1199px) {
  .hw-hero__pins { display: none; }
}

main > .hero.hw-hero > .wrap.hw-hero__wrap {
  position: relative;
  z-index: 6;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: clamp(28px, 4.2vh, 48px);
  pointer-events: none;
}
.hw-hero__copy > *,
.hw-hero__aside,
.hw-hero__dock {
  pointer-events: auto;
}
.hw-hero__stage {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) auto;
  gap: clamp(24px, 4vw, 56px);
  align-items: end;
}
.hw-hero__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.hw-hero h1 {
  font-family: var(--font-display);
  font-size: clamp(42px, 5vw, 72px);
  font-weight: 400;
  line-height: 1.02;
  letter-spacing: -0.025em;
  color: #ffffff;
  max-width: 14ch;
  margin: 0;
  text-wrap: balance;
  text-shadow: 0 6px 32px rgba(4, 10, 20, 0.36);
}
.hw-hero__accent {
  color: #8fd0ff;
}
.hw-hero__lead {
  margin-top: 16px;
  font-size: clamp(16px, 1.15vw, 18.5px);
  line-height: 1.5;
  color: rgba(240, 246, 252, 0.90) !important;
  max-width: 44ch;
  text-wrap: pretty;
}
.hw-hero__actions {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.hw-hero .btn-row {
  margin-top: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.hw-hero__cta-primary {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 24px;
  border-radius: 999px;
  background: #ffffff;
  color: #141d30;
  border: 1px solid #ffffff;
  font-weight: 600;
  font-size: 14.5px;
  text-decoration: none;
  box-shadow: 0 10px 28px rgba(4, 10, 20, 0.28);
}
.hw-hero__cta-primary:hover {
  background: #e6f3fd;
  border-color: #e6f3fd;
  color: #0e1728;
}
.hw-hero__cta-ghost {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 20px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.11);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  font-weight: 500;
  font-size: 14.5px;
  text-decoration: none;
}
.hw-hero__cta-ghost:hover {
  background: rgba(255, 255, 255, 0.20);
  border-color: rgba(255, 255, 255, 0.50);
  color: #ffffff;
}
.hw-hero__meta {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: rgba(226, 236, 248, 0.80);
  letter-spacing: 0.01em;
}

/* Single morphing glass card anchored bottom-right: expands upward with zero layout shift */
.hw-hero__aside {
  justify-self: end;
  position: relative;
  width: 304px;
  height: 62px;
  z-index: 6;
}
.hw-hero-card {
  position: absolute;
  right: 0;
  bottom: 0;
  display: flex;
  justify-content: flex-end;
}
.hw-hero-card__surface {
  width: 304px;
  border-radius: 18px;
  background: rgba(8, 16, 28, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.20);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  color: #ffffff;
  box-shadow: 0 20px 50px rgba(4, 10, 20, 0.44);
  transform-origin: bottom right;
  transition:
    background-color 200ms var(--hw-ease-out),
    border-color 200ms var(--hw-ease-out);
}
.hw-hero-card.is-expanded .hw-hero-card__surface {
  width: 332px;
  background: rgba(8, 16, 28, 0.86);
  border-color: rgba(255, 255, 255, 0.24);
}
.hw-hero-card__trigger {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 12px 8px 8px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
@media (hover: hover) and (pointer: fine) {
  .hw-hero-card:not(.is-expanded) .hw-hero-card__surface:hover {
    border-color: rgba(143, 208, 255, 0.52);
    background: rgba(8, 16, 28, 0.78);
  }
}
.hw-hero-card__thumb {
  flex: none;
  width: 60px;
  height: 44px;
  border-radius: 10px;
  overflow: hidden;
  background: #122036;
}
.hw-hero-card__thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hw-hero-card__trigger-copy {
  min-width: 0;
  flex: 1 1 auto;
  display: grid;
  gap: 2px;
}
.hw-hero-card__trigger-kicker {
  font-size: 11px;
  font-weight: 600;
  color: #8fd0ff;
  letter-spacing: 0.02em;
}
.hw-hero-card__trigger-title {
  font-family: var(--font-display);
  font-size: 15px;
  line-height: 1.2;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hw-hero-card__trigger-icon {
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  transition: background-color 180ms var(--hw-ease-out);
}
.hw-hero-card__trigger:hover .hw-hero-card__trigger-icon {
  background: rgba(143, 208, 255, 0.24);
}
@keyframes hwCardMorphIn {
  from { opacity: 0; transform: translateY(6px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes hwCardMorphOut {
  from { opacity: 1; transform: translateY(0) scale(1); }
  to { opacity: 0; transform: translateY(6px) scale(0.96); }
}
.hw-hero-card__expanded {
  position: relative;
  padding: 10px;
  transform-origin: bottom right;
  animation: hwCardMorphIn 240ms var(--hw-ease-out) forwards;
}
.hw-hero-card__expanded.is-closing {
  animation: hwCardMorphOut 180ms var(--hw-ease-out) forwards;
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .hw-hero-card__expanded {
    animation: none;
    transition: opacity 120ms ease;
  }
  .hw-hero-card__expanded.is-closing {
    animation: none;
    opacity: 0;
  }
}
.hw-hero-card__close {
  position: absolute;
  top: 18px;
  right: 18px;
  z-index: 2;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(8, 16, 28, 0.72);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #ffffff;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 160ms var(--hw-ease-out), transform 100ms ease-out;
}
.hw-hero-card__close:hover {
  background: rgba(8, 16, 28, 0.92);
  border-color: rgba(143, 208, 255, 0.6);
}
.hw-hero-card__close:active {
  transform: scale(0.94);
}
.hw-hero-card__link {
  display: block;
  color: inherit;
  text-decoration: none;
}
.hw-hero-card__media {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  aspect-ratio: 16 / 9;
  background: #122036;
}
.hw-hero-card__media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 500ms var(--hw-ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .hw-hero-card__link:hover .hw-hero-card__media img {
    transform: scale(1.04);
  }
}
.hw-hero-card__badge {
  position: absolute;
  left: 10px;
  bottom: 10px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(8, 16, 28, 0.74);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(8px);
  font-size: 11px;
  font-weight: 500;
  color: #ffffff;
}
.hw-hero-card__body {
  padding: 10px 4px 4px;
  display: grid;
  gap: 4px;
}
.hw-hero-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.hw-hero-card__region {
  color: rgba(220, 232, 245, 0.80);
}
.hw-hero-card__price {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: #8fd0ff;
  white-space: nowrap;
}
.hw-hero-card__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 400;
  line-height: 1.2;
  letter-spacing: -0.015em;
  color: #ffffff;
}
.hw-hero-card__desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.42;
  color: rgba(225, 236, 247, 0.78);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.hw-hero-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 4px 2px;
  margin-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}
.hw-hero-card__dots {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.hw-hero-card__dot {
  width: 18px;
  height: 6px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.30);
  transform: scaleX(0.42);
  transform-origin: center;
  cursor: pointer;
  transition: transform 220ms var(--hw-ease-out), background-color 220ms var(--hw-ease-out);
}
.hw-hero-card__dot.is-active {
  transform: scaleX(1);
  background: #8fd0ff;
}
.hw-hero-card__more {
  font-size: 12.5px;
  font-weight: 600;
  color: #8fd0ff;
  text-decoration: none;
}
.hw-hero-card__more:hover {
  color: #ffffff;
}

/* Streamlined frosted-glass booking dock inside the hero (hairline dividers, zero box-in-box) */
.hw-hero__dock {
  width: 100%;
}
.hw-widget__mobile-trigger {
  display: none;
}
.hw-hero .hw-widget {
  margin-top: 0;
  background: rgba(8, 16, 28, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border-radius: 18px;
  padding: 10px 14px 12px;
  box-shadow: 0 24px 60px rgba(4, 10, 20, 0.42);
  color: #ffffff;
}
.hw-hero .hw-widget__top {
  border-bottom-color: rgba(255, 255, 255, 0.10);
  padding: 0 2px 10px;
}
.hw-hero .hw-widget__tabs {
  background: rgba(255, 255, 255, 0.08);
  padding: 3px;
}
.hw-hero .hw-widget__tab {
  color: rgba(235, 242, 250, 0.78);
  font-size: 12.5px;
  padding: 6px 13px;
}
.hw-hero .hw-widget__tab:hover {
  color: #ffffff;
}
.hw-hero .hw-widget__tab.is-active {
  background: #ffffff;
  color: #141d30;
}
.hw-hero .hw-widget__meta {
  color: rgba(220, 232, 245, 0.68);
  font-size: 12px;
}
.hw-hero .hw-widget__grid {
  padding-top: 8px;
  gap: 0;
}
.hw-hero .hw-widget__field {
  background: transparent;
  border: 0;
  border-radius: 10px;
  padding: 6px 14px;
  position: relative;
}
@media (min-width: 1024px) {
  .hw-hero .hw-widget__field + .hw-widget__field::before {
    content: "";
    position: absolute;
    left: 0;
    top: 10px;
    bottom: 10px;
    width: 1px;
    background: rgba(255, 255, 255, 0.14);
  }
}
.hw-hero .hw-widget__field:hover {
  background: rgba(255, 255, 255, 0.08);
}
.hw-hero .hw-widget__field:focus-within {
  background: rgba(255, 255, 255, 0.11);
  box-shadow: inset 0 0 0 1px rgba(143, 208, 255, 0.55);
}
.hw-hero .hw-widget__field label {
  color: rgba(215, 228, 242, 0.72);
  font-size: 10.5px;
}
.hw-hero .hw-widget__field input,
.hw-hero .hw-widget__field select {
  color: #ffffff;
  color-scheme: dark;
  font-size: 14px;
}
.hw-hero .hw-widget__field input::placeholder {
  color: rgba(215, 228, 242, 0.52);
}
.hw-hero .hw-widget__field select option {
  background: #0e1929;
  color: #ffffff;
}
.hw-hero .hw-widget__action {
  padding-left: 10px;
}
.hw-hero .hw-widget__submit {
  background: #3d8fce;
  color: #ffffff;
  border-color: #3d8fce;
  border-radius: 12px;
  min-height: 44px;
}
.hw-hero .hw-widget__submit:hover {
  background: #52a3db;
  border-color: #52a3db;
}

@media (max-width: 1023px) {
  .hw-hero__stage {
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
  }
  .hw-hero__aside {
    justify-self: start;
  }
  .hw-hero-card {
    right: auto;
    left: 0;
    justify-content: flex-start;
  }
  .hw-hero-card__surface,
  .hw-hero-card__expanded {
    transform-origin: bottom left;
  }
  .hw-hero .hw-widget__grid {
    gap: 8px;
  }
  .hw-hero .hw-widget__action {
    padding-left: 0;
  }
}
@media (max-width: 639px) {
  main > .hero.hw-hero {
    min-height: 100svh;
    padding-top: calc(var(--nav, 64px) + 28px);
    padding-bottom: 24px;
  }
  .hw-hero__bg {
    object-position: 64% 40%;
  }
  .hw-hero__scrim {
    background:
      linear-gradient(180deg, rgba(6, 13, 24, 0.54) 0%, rgba(6, 13, 24, 0.34) 44%, rgba(6, 13, 24, 0.86) 100%);
  }
  .hw-hero__aside {
    display: none;
  }
  .hw-hero .btn-row {
    width: 100%;
  }
  .hw-hero__cta-primary,
  .hw-hero__cta-ghost {
    flex: 1 1 auto;
    justify-content: center;
  }
  .hw-hero .hw-widget {
    padding: 0;
    overflow: hidden;
  }
  .hw-widget__mobile-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 14px 16px;
    border: 0;
    background: transparent;
    color: #ffffff;
    text-align: left;
    cursor: pointer;
  }
  .hw-widget__mobile-copy {
    display: grid;
    gap: 2px;
  }
  .hw-widget__mobile-copy strong {
    font-size: 14.5px;
    font-weight: 600;
  }
  .hw-widget__mobile-copy span {
    font-size: 12px;
    color: rgba(220, 232, 245, 0.76);
  }
  .hw-widget__mobile-pill {
    flex: none;
    padding: 8px 14px;
    border-radius: 999px;
    background: #3d8fce;
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 600;
  }
  .hw-widget__body {
    display: grid;
    grid-template-rows: 0fr;
    opacity: 0;
    transition:
      grid-template-rows 260ms cubic-bezier(0.32, 0.72, 0, 1),
      opacity 200ms var(--hw-ease-out);
  }
  .hw-widget__body-inner {
    overflow: hidden;
    padding: 0 14px;
    transform: translateY(-6px);
    transition: transform 220ms var(--hw-ease-out);
  }
  .hw-widget.is-mobile-open .hw-widget__body {
    grid-template-rows: 1fr;
    opacity: 1;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
  }
  .hw-widget.is-mobile-open .hw-widget__body-inner {
    padding: 12px 14px 14px;
    transform: translateY(0);
  }
  @media (prefers-reduced-motion: reduce) {
    .hw-widget__body {
      transition: opacity 140ms ease;
    }
    .hw-widget__body-inner {
      transform: none !important;
      transition: none;
    }
  }
  .hw-hero .hw-widget__field {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.10);
  }
}

/* Fix excessive 100lvh / 200lvh voids: use natural editorial vertical rhythm */
main > .section { min-height: auto !important; height: auto !important; padding-block: clamp(56px, 6.5vw, 96px) !important; }
main > .section > .wrap { height: auto !important; min-height: auto !important; }
main > .section .fill { flex: none !important; height: auto !important; min-height: auto !important; overflow: visible !important; }
main > .section.statement { padding-block: clamp(56px, 7vw, 88px) !important; }
main > .section .section-head { margin-bottom: clamp(28px, 3vw, 40px); }
main #fleet .frame--fill { height: auto; aspect-ratio: 4 / 3; max-height: 440px; }

/* Open-ground Apple-style product display fleet carousel (no enclosing box, oversized vehicle, top-aligned info, bottom-left image-only switcher) */
.hw-fc {
  display: block;
}
.hw-fc__stage {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(320px, 0.9fr);
  gap: clamp(24px, 4vw, 56px);
  align-items: stretch;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  overflow: visible;
  touch-action: pan-y;
}
.hw-fc__showcase {
  display: flex;
  flex-direction: column;
  gap: clamp(18px, 2.4vw, 28px);
  min-width: 0;
}
.hw-fc__visual {
  position: relative;
  display: grid;
  place-items: center;
  min-height: clamp(260px, 34vw, 450px);
  user-select: none;
}
@keyframes hwVehicleInNext {
  from { opacity: 0; transform: translate3d(44px, 0, 0) scale(0.97); }
  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes hwVehicleInPrev {
  from { opacity: 0; transform: translate3d(-44px, 0, 0) scale(0.97); }
  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
.hw-fc__vehicle-wrap {
  width: 100%;
  display: grid;
  place-items: center;
}
.hw-fc__vehicle {
  position: relative;
  z-index: 1;
  width: 100%;
  display: grid;
  place-items: center;
}
.hw-fc__vehicle.is-next {
  animation: hwVehicleInNext 420ms cubic-bezier(0.22, 1, 0.36, 1);
}
.hw-fc__vehicle.is-prev {
  animation: hwVehicleInPrev 420ms cubic-bezier(0.22, 1, 0.36, 1);
}
.hw-fc__vehicle img {
  position: relative;
  z-index: 1;
  width: min(100%, 840px);
  height: auto;
  max-height: clamp(250px, 34vw, 450px);
  object-fit: contain;
  display: block;
  transform: scaleX(-1);
  filter: drop-shadow(0 22px 30px rgba(15, 23, 42, 0.14));
}
.hw-fc__shadow {
  position: absolute;
  bottom: 2%;
  width: 78%;
  height: 24px;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(15, 23, 42, 0.20) 0%, rgba(15, 23, 42, 0.05) 52%, transparent 74%);
  pointer-events: none;
}
/* Clean open-ground image-only thumbnail row anchored bottom-right */
.hw-fc__dock {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  align-self: flex-end;
  margin-top: auto;
  padding-top: 16px;
  background: transparent;
  border: 0;
}
.hw-fc__thumb {
  position: relative;
  width: clamp(72px, 6.8vw, 96px);
  height: clamp(46px, 4.4vw, 60px);
  padding: 5px 6px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  display: grid;
  place-items: center;
  cursor: pointer;
  opacity: 0.48;
  transition:
    opacity 180ms var(--hw-ease-out),
    transform 180ms var(--hw-ease-out),
    background-color 180ms var(--hw-ease-out),
    border-color 180ms var(--hw-ease-out);
}
.hw-fc__thumb::after {
  content: "";
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 0;
  height: 2px;
  border-radius: 999px;
  background: color-mix(in oklab, var(--ink) 16%, transparent);
  opacity: 0;
  transition: opacity 200ms var(--hw-ease-out);
}
.hw-fc__thumb.is-active::after {
  opacity: 1;
}
@keyframes hwFleetAutoProgress {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
.hw-fc__thumb-progress {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 0;
  height: 2px;
  border-radius: 999px;
  background: var(--accent);
  transform-origin: left center;
  transform: scaleX(1);
}
.hw-fc.is-playing .hw-fc__thumb-progress {
  animation: hwFleetAutoProgress 6500ms linear forwards;
}
@media (hover: hover) and (pointer: fine) {
  .hw-fc__thumb:hover {
    opacity: 0.90;
    background: var(--surface);
    transform: translateY(-2px);
  }
}
.hw-fc__thumb:active {
  transform: scale(0.95);
}
.hw-fc__thumb.is-active {
  opacity: 1;
  background: var(--surface);
  border-color: color-mix(in oklab, var(--ink) 16%, transparent);
}
.hw-fc__thumb img {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
  transform: scaleX(-1);
}
.hw-fc__info {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-top: 8px;
}
.hw-fc__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.hw-fc__badge {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.hw-fc__arrows {
  display: inline-flex;
  gap: 8px;
}
.hw-fc__arrow {
  width: 38px;
  height: 38px;
  border-radius: 999px;
  border: 1px solid color-mix(in oklab, var(--ink) 14%, transparent);
  background: #ffffff;
  color: var(--ink);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: transform 120ms ease-out, border-color 180ms var(--hw-ease-out), background-color 180ms var(--hw-ease-out);
}
.hw-fc__arrow:hover {
  border-color: var(--ink);
  background: #ffffff;
}
.hw-fc__arrow:active {
  transform: scale(0.93);
}
.hw-fc__copy {
  display: grid;
  gap: 14px;
}
.hw-fc__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(28px, 3vw, 40px);
  font-weight: 400;
  line-height: 1.1;
  letter-spacing: -0.022em;
  color: var(--ink);
}
.hw-fc__desc {
  margin: 0;
  font-size: 15.5px;
  line-height: 1.55;
  color: var(--muted);
  max-width: 44ch;
}
.hw-fc__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.hw-fc__chips li {
  padding: 6px 12px;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid color-mix(in oklab, var(--ink) 10%, transparent);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}
.hw-fc__price-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 14px;
  padding-top: 6px;
  border-top: 1px solid color-mix(in oklab, var(--ink) 10%, transparent);
}
.hw-fc__price {
  font-family: var(--font-display);
  font-size: clamp(24px, 2.2vw, 30px);
  font-weight: 500;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
.hw-fc__price-note {
  font-size: 13px;
  color: var(--muted);
}
.hw-fc__cta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-top: 4px;
}
.hw-fc__cta {
  border-radius: 999px;
  height: 46px;
  padding: 0 22px;
}

@media (max-width: 1023px) {
  .hw-fc__stage {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
}
@media (max-width: 639px) {
  .hw-fc__stage {
    padding: 20px;
    border-radius: 20px;
  }
  .hw-fc__visual {
    min-height: 190px;
  }
  .hw-fc__dock {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .hw-fc__thumb {
    width: 100%;
    height: 48px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hw-fc__vehicle,
  .hw-fc__copy {
    animation: none !important;
  }
}
main #how[data-moment="pinned-chapters"] { min-height: auto !important; height: auto !important; }
main #how[data-moment="pinned-chapters"] .mo-pc__grid { position: static !important; height: auto !important; padding-top: 0 !important; align-items: center; }
footer.footer.closing { min-height: auto !important; height: auto !important; padding-block: clamp(56px, 6vw, 88px) clamp(32px, 4vw, 48px) !important; }
footer.closing > .wrap { min-height: auto !important; row-gap: clamp(36px, 5vw, 64px); }
.btn { transition: transform 150ms var(--hw-ease-out), background-color 150ms var(--hw-ease-out), color 150ms var(--hw-ease-out), border-color 150ms var(--hw-ease-out); }
.btn:active { transform: scale(0.97); }

/* Quick booking widget integrated below the split hero */
.hw-widget {
  margin-top: clamp(28px, 3.5vw, 44px);
  border: 1px solid color-mix(in oklab, var(--ink) 12%, transparent);
  border-radius: var(--r-lg);
  background: var(--bg);
  padding: 16px;
  box-shadow: 0 14px 40px rgba(31, 43, 77, 0.07);
}
.hw-widget__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 4px 14px;
  border-bottom: 1px solid color-mix(in oklab, var(--ink) 10%, transparent);
}
.hw-widget__tabs {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: var(--surface);
}
.hw-widget__tab {
  border: 0;
  background: transparent;
  color: var(--muted);
  font-family: var(--font-text);
  font-size: 13px;
  font-weight: 600;
  padding: 7px 14px;
  border-radius: 999px;
  cursor: pointer;
  transition: background-color 150ms var(--hw-ease-out), color 150ms var(--hw-ease-out), transform 150ms var(--hw-ease-out);
}
.hw-widget__tab:hover { color: var(--ink); }
.hw-widget__tab:active { transform: scale(0.97); }
.hw-widget__tab.is-active {
  background: var(--ink);
  color: #ffffff;
}
.hw-widget__meta {
  font-size: 12px;
  color: var(--muted);
}
.hw-widget__grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
  padding-top: 12px;
  align-items: center;
}
.hw-widget__field {
  border-radius: var(--r-md);
  padding: 8px 12px;
  transition: background-color 150ms var(--hw-ease-out), border-color 150ms var(--hw-ease-out);
}
.hw-widget__field:hover { background: var(--surface); }
.hw-widget__field:focus-within {
  background: var(--surface);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--ink) 22%, transparent);
}
.hw-widget__field label {
  display: block;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 3px;
}
.hw-widget__field input,
.hw-widget__field select {
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-family: var(--font-text);
  font-size: 14px;
  font-weight: 500;
  padding: 2px 0;
  outline: none;
}
.hw-widget__action { display: flex; }
.hw-widget__submit {
  width: 100%;
  min-height: 48px;
  justify-content: center;
  font-weight: 600;
}
@media (max-width: 1023px) {
  .hw-widget__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .hw-widget__action { grid-column: 1 / -1; }
}
@media (max-width: 639px) {
  .hw-widget__grid { grid-template-columns: minmax(0, 1fr); }
  .hw-widget__meta { display: none; }
}

/* Apple-style interactive airport transfers corridor showcase */
.hw-tr {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: clamp(28px, 4vw, 56px);
  align-items: stretch;
}
.hw-tr__list-col {
  display: flex;
  flex-direction: column;
}
.hw-tr__perks {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}
.hw-tr__perks span {
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid color-mix(in oklab, var(--ink) 8%, transparent);
  font-size: 12px;
  font-weight: 500;
  color: var(--ink);
}
.hw-tr__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.hw-tr__row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  padding: 15px 16px;
  border-radius: 16px;
  border: 1px solid color-mix(in oklab, var(--ink) 9%, transparent);
  background: #ffffff;
  color: var(--ink);
  text-decoration: none;
  transition:
    background-color 180ms var(--hw-ease-out),
    border-color 180ms var(--hw-ease-out),
    transform 180ms var(--hw-ease-out);
}
.hw-tr__row:active {
  transform: scale(0.985);
}
.hw-tr__row.is-active {
  background: #f4f7fb;
  border-color: color-mix(in oklab, var(--ink) 26%, transparent);
  transform: translateX(4px);
}
.hw-tr__code {
  display: inline-grid;
  place-items: center;
  min-width: 48px;
  height: 32px;
  padding: 0 8px;
  border-radius: 9px;
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font-text);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  transition: background-color 180ms var(--hw-ease-out), color 180ms var(--hw-ease-out);
}
.hw-tr__row.is-active .hw-tr__code {
  background: var(--ink);
  color: #ffffff;
}
.hw-tr__route {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.hw-tr__route strong {
  font-size: 15.5px;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.25;
}
.hw-tr__route small {
  font-size: 13px;
  color: var(--muted);
}
.hw-tr__price-wrap {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.hw-tr__price {
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  white-space: nowrap;
}
.hw-tr__go {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: var(--surface);
  color: var(--ink);
  transition: transform 180ms var(--hw-ease-out), background-color 180ms var(--hw-ease-out), color 180ms var(--hw-ease-out);
}
.hw-tr__row.is-active .hw-tr__go {
  background: var(--accent);
  color: #ffffff;
  transform: translateX(2px);
}
.hw-tr__foot {
  margin-top: 20px;
}

/* Live destination visual + Apple Wallet-style frosted arrival pass */
.hw-tr__stage {
  position: relative;
  border-radius: 24px;
  overflow: hidden;
  min-height: 440px;
  background: #0d1726;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 18px;
}
.hw-tr__media {
  position: absolute;
  inset: -6% 0;
  z-index: 0;
}
.hw-tr__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transform: scale(1.04);
  transition: opacity 480ms cubic-bezier(0.22, 1, 0.36, 1), transform 700ms cubic-bezier(0.22, 1, 0.36, 1);
}
.hw-tr__img.is-active {
  opacity: 1;
  transform: scale(1);
}
.hw-tr__scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(180deg, rgba(7, 14, 26, 0.04) 24%, rgba(7, 14, 26, 0.72) 100%);
  pointer-events: none;
}
.hw-tr__pass {
  position: relative;
  z-index: 2;
  display: grid;
  gap: 14px;
  padding: 16px 18px;
  border-radius: 18px;
  background: rgba(8, 16, 28, 0.76);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(18px) saturate(145%);
  -webkit-backdrop-filter: blur(18px) saturate(145%);
  color: #ffffff;
}
.hw-tr__pass-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.hw-tr__corridor {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.hw-tr__iata {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #8fd0ff;
}
.hw-tr__flight-line {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: rgba(255, 255, 255, 0.72);
}
.hw-tr__plane {
  display: inline-flex;
  color: #8fd0ff;
}
.hw-tr__dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background: #8fd0ff;
}
.hw-tr__dashes {
  width: 28px;
  border-top: 1px dashed rgba(255, 255, 255, 0.42);
}
.hw-tr__dest {
  font-family: var(--font-display);
  font-size: 20px;
  line-height: 1.15;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hw-tr__pass-price {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
  white-space: nowrap;
}
.hw-tr__pass-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}
.hw-tr__pass-note {
  margin: 0;
  font-size: 12.5px;
  color: rgba(225, 236, 247, 0.80);
}
.hw-tr__pass-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 999px;
  background: #ffffff;
  color: #141d30;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 160ms var(--hw-ease-out), transform 100ms ease-out;
}
.hw-tr__pass-btn:hover {
  background: #e6f3fd;
}
.hw-tr__pass-btn:active {
  transform: scale(0.96);
}
@media (max-width: 1023px) {
  .hw-tr {
    grid-template-columns: minmax(0, 1fr);
  }
  .hw-tr__stage {
    min-height: 360px;
  }
}
@media (max-width: 639px) {
  .hw-tr__row {
    padding: 13px 14px;
    gap: 10px;
  }
  .hw-tr__code {
    min-width: 42px;
    font-size: 11px;
  }
  .hw-tr__stage {
    min-height: 300px;
    padding: 12px;
  }
  .hw-tr__pass-bottom {
    flex-direction: column;
    align-items: flex-start;
  }
}

.rows .rows__name small { display: block; font-weight: 400; color: var(--muted); font-size: var(--t-small); margin-top: 2px; }
.transfer-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--s-1) var(--s-5); align-items: baseline; width: 100%; grid-column: 1 / -1; }
.transfer-row:hover .rows__name { text-decoration: underline; text-decoration-color: var(--ink); text-underline-offset: 4px; }
.transfer-photo { position: relative; margin: 0; border-radius: var(--r-lg); overflow: clip; height: min(520px, var(--ly-fit)); background: var(--surface); }
/* Apple Newsroom-style editorial travel guide spread */
.hw-journal {
  display: grid;
  grid-template-columns: minmax(0, 1.24fr) minmax(0, 1fr);
  gap: clamp(18px, 2.2vw, 28px);
}
.hw-journal__card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: clamp(380px, 34vw, 490px);
  padding: clamp(20px, 2.2vw, 28px);
  border-radius: 24px;
  overflow: hidden;
  background: #0d1726;
  color: #ffffff;
  text-decoration: none;
  isolation: isolate;
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
@media (hover: hover) and (pointer: fine) {
  .hw-journal__card:hover {
    transform: translateY(-3px);
  }
}
.hw-journal__card:active {
  transform: scale(0.985);
}
.hw-journal__media {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
}
.hw-journal__media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 700ms cubic-bezier(0.22, 1, 0.36, 1);
}
@media (hover: hover) and (pointer: fine) {
  .hw-journal__card:hover .hw-journal__media img {
    transform: scale(1.045);
  }
}
.hw-journal__scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(180deg, rgba(7, 14, 26, 0.32) 0%, rgba(7, 14, 26, 0.06) 34%, rgba(7, 14, 26, 0.54) 64%, rgba(7, 14, 26, 0.92) 100%);
  pointer-events: none;
}
.hw-journal__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.hw-journal__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.hw-journal__tag {
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(8, 16, 28, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: #ffffff;
}
.hw-journal__go {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #ffffff;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms var(--hw-ease-out), color 200ms var(--hw-ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .hw-journal__card:hover .hw-journal__go {
    background: #ffffff;
    color: #141d30;
    transform: translate(2px, -2px);
  }
}
.hw-journal__body {
  position: relative;
  z-index: 2;
  display: grid;
  gap: 8px;
  max-width: 52ch;
}
.hw-journal__date {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #8fd0ff;
}
.hw-journal__body h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(23px, 2.2vw, 31px);
  font-weight: 400;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: #ffffff;
}
.hw-journal__excerpt {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.5;
  color: rgba(235, 242, 250, 0.84);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.hw-journal__read {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #ffffff;
}
.hw-journal__read svg {
  transition: transform 200ms var(--hw-ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .hw-journal__card:hover .hw-journal__read svg {
    transform: translateX(3px);
  }
}
@media (max-width: 900px) {
  .hw-journal {
    grid-template-columns: minmax(0, 1fr);
  }
  .hw-journal__card {
    min-height: 360px;
  }
}

#journal .tile__media { aspect-ratio: 16 / 10; }
.transfer-photo > img { display: block; width: 100%; height: 100%; object-fit: cover; }
.transfers-foot { margin-top: var(--s-5); }
/* Apple-style alpine closing CTA banner + structured footer */
.hw-footer {
  background: #f8fafc;
  border-top: 1px solid color-mix(in oklab, var(--ink) 8%, transparent);
}
.hw-footer__wrap {
  display: grid;
  gap: clamp(40px, 5vw, 64px);
}
.hw-close-banner {
  position: relative;
  border-radius: 28px;
  overflow: hidden;
  background: #070f1c;
  color: #ffffff;
  isolation: isolate;
}
.hw-close-banner__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 35%;
  opacity: 0.42;
  pointer-events: none;
}
.hw-close-banner__scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(96deg, rgba(7, 15, 28, 0.88) 0%, rgba(7, 15, 28, 0.62) 52%, rgba(7, 15, 28, 0.42) 100%),
    linear-gradient(180deg, rgba(7, 15, 28, 0.20) 0%, rgba(7, 15, 28, 0.72) 100%);
  pointer-events: none;
}
.hw-close-banner__inner {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: clamp(24px, 3vw, 40px);
  padding: clamp(32px, 5vw, 64px);
}
.hw-close-banner__copy {
  display: grid;
  gap: 14px;
  max-width: 560px;
}
.hw-close-banner__eyebrow {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #8fd0ff;
}
.hw-close-banner__copy h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(34px, 4.2vw, 56px);
  font-weight: 400;
  line-height: 1.05;
  letter-spacing: -0.025em;
  color: #ffffff;
}
.hw-close-banner__lead {
  margin: 0;
  font-size: clamp(15.5px, 1.1vw, 18px);
  line-height: 1.55;
  color: rgba(235, 242, 250, 0.84);
}
.hw-close-banner__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.hw-close-banner__primary {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 50px;
  padding: 0 26px;
  border-radius: 999px;
  background: #ffffff;
  color: #141d30;
  border: 1px solid #ffffff;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
  transition: background-color 160ms var(--hw-ease-out), transform 100ms ease-out;
}
.hw-close-banner__primary:hover {
  background: #e6f3fd;
  border-color: #e6f3fd;
  color: #0e1728;
}
.hw-close-banner__primary:active {
  transform: scale(0.97);
}
.hw-close-banner__ghost {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 50px;
  padding: 0 22px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.10);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  font-size: 14.5px;
  font-weight: 500;
  text-decoration: none;
  transition: background-color 160ms var(--hw-ease-out), border-color 160ms var(--hw-ease-out), transform 100ms ease-out;
}
.hw-close-banner__ghost:hover {
  background: rgba(255, 255, 255, 0.20);
  border-color: rgba(255, 255, 255, 0.50);
  color: #ffffff;
}
.hw-close-banner__ghost:active {
  transform: scale(0.97);
}
.hw-footer__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.7fr) minmax(0, 1.3fr);
  gap: clamp(28px, 4vw, 56px);
  align-items: start;
}
.hw-footer__brand {
  display: grid;
  gap: 14px;
  justify-items: start;
}
.hw-footer__logo img {
  display: block;
  height: 44px;
  width: auto;
}
.hw-footer__address {
  font-style: normal;
  font-family: var(--font-display);
  font-size: clamp(20px, 1.8vw, 24px);
  line-height: 1.25;
  color: var(--ink);
  max-width: 24ch;
}
.hw-footer__nav h3,
.hw-footer__schedule h3 {
  margin: 0 0 14px;
  font-family: var(--font-text);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}
.hw-footer__nav ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.hw-footer__nav a {
  color: var(--ink);
  font-size: 14.5px;
  text-decoration: none;
  transition: color 160ms var(--hw-ease-out);
}
.hw-footer__nav a:hover {
  color: var(--accent);
}
.hw-footer__hours {
  margin: 0;
  display: grid;
  gap: 12px;
}
.hw-footer__hours > div {
  display: grid;
  grid-template-columns: minmax(120px, 145px) minmax(0, 1fr);
  gap: 8px 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid color-mix(in oklab, var(--ink) 8%, transparent);
  font-size: 14px;
}
.hw-footer__hours > div:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}
.hw-footer__hours dt {
  color: var(--muted);
}
.hw-footer__hours dd {
  margin: 0;
  color: var(--ink);
  font-weight: 500;
}
.hw-footer__legal {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 24px;
  border-top: 1px solid color-mix(in oklab, var(--ink) 10%, transparent);
  font-size: 13px;
  color: var(--muted);
}
@media (max-width: 960px) {
  .hw-footer__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
  }
}
@media (max-width: 639px) {
  .hw-close-banner {
    border-radius: 22px;
  }
  .hw-close-banner__actions {
    width: 100%;
  }
  .hw-close-banner__primary,
  .hw-close-banner__ghost {
    flex: 1 1 auto;
    justify-content: center;
  }
  .hw-footer__hours > div {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
}

.closing__cta > .btn--xl { flex: none; }
/* Apple-style split FAQ accordion (sticky left intro + fluid right cards) */
main > .section > .wrap.hw-faq {
  display: grid;
  grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.25fr);
  gap: clamp(32px, 5vw, 72px);
  align-items: start;
}
.hw-faq__aside {
  display: grid;
  gap: 16px;
}
@media (min-width: 1024px) {
  .hw-faq__aside {
    position: sticky;
    top: calc(var(--nav, 72px) + 32px);
  }
}
.hw-faq__aside h2 {
  margin: 0;
}
.hw-faq__lead {
  margin: 0;
  color: var(--muted);
  font-size: 16px;
  line-height: 1.55;
  max-width: 38ch;
}
.hw-faq__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-top: 8px;
}
.hw-faq__cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 20px;
  border-radius: 999px;
  background: var(--ink);
  color: #ffffff;
  border: 1px solid var(--ink);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 160ms var(--hw-ease-out), transform 100ms ease-out;
}
.hw-faq__cta:hover {
  background: #2b3a63;
  border-color: #2b3a63;
  color: #ffffff;
}
.hw-faq__cta:active {
  transform: scale(0.97);
}
.hw-faq__list {
  display: grid;
  gap: 10px;
}
.hw-faq__item {
  border-radius: 18px;
  background: #ffffff;
  border: 1px solid color-mix(in oklab, var(--ink) 9%, transparent);
  transition: border-color 200ms var(--hw-ease-out);
}
.hw-faq__item.is-open {
  border-color: color-mix(in oklab, var(--ink) 22%, transparent);
  box-shadow: 0 12px 32px rgba(31, 43, 77, 0.06);
}
.hw-faq__heading {
  margin: 0;
}
.hw-faq__trigger {
  width: 100%;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  padding: 20px 22px;
  border: 0;
  background: transparent;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
  font-family: var(--font-text);
  transition: transform 100ms ease-out;
}
.hw-faq__trigger:active {
  transform: scale(0.992);
}
.hw-faq__num {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.hw-faq__item.is-open .hw-faq__num {
  color: var(--accent);
}
.hw-faq__q {
  font-family: var(--font-display);
  font-size: clamp(19px, 1.6vw, 22px);
  font-weight: 400;
  line-height: 1.25;
  letter-spacing: -0.015em;
  color: var(--ink);
}
.hw-faq__icon {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background: var(--surface);
  color: var(--ink);
  display: grid;
  place-items: center;
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms var(--hw-ease-out), color 200ms var(--hw-ease-out);
}
.hw-faq__item.is-open .hw-faq__icon {
  transform: rotate(45deg);
  background: var(--ink);
  color: #ffffff;
}
.hw-faq__panel {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 320ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 240ms var(--hw-ease-out);
}
.hw-faq__item.is-open .hw-faq__panel {
  grid-template-rows: 1fr;
  opacity: 1;
}
.hw-faq__panel-inner {
  overflow: hidden;
}
.hw-faq__a {
  margin: 0;
  padding: 0 22px 22px calc(22px + 16px + 18px);
  font-size: 15px;
  line-height: 1.6;
  color: var(--muted);
  max-width: 58ch;
}
@media (max-width: 1023px) {
  main > .section > .wrap.hw-faq {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }
}
@media (max-width: 639px) {
  .hw-faq__trigger {
    padding: 16px 18px;
    gap: 12px;
  }
  .hw-faq__a {
    padding: 0 18px 18px 18px;
  }
}

.faq--two { display: grid; grid-template-columns: minmax(0, 1fr); column-gap: var(--gutter); align-items: start; }
.footer__legal-copy { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0 var(--s-4); }
@media (min-width: 1024px) {
  .faq--two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .faq--two > .faq__item:nth-child(2) { padding-top: 0; }
  main #how[data-moment="pinned-chapters"].is-live > .mo-pc__grid { align-content: start; padding-top: var(--padt); }
}
@media (min-width: 640px) and (max-width: 1023px) {
  .transfer-photo { height: auto; aspect-ratio: 1 / 1; margin-top: var(--s-6); }
  #tours { --h: 2; }
  #fleet { --h: 2; }
  #transfers { --h: 2; }
}
@media (max-width: 639px) {
  .transfer-photo { height: auto; aspect-ratio: 16 / 9; max-height: 156px; margin-top: var(--s-3); }
  #transfers .section-head { margin-bottom: var(--s-4); }
  #transfers .section-head p { display: none; }
  #transfers .rows > li { padding-block: var(--s-2); }
  #transfers .transfers-foot { margin-top: var(--s-3); }
  #fleet { --hm: 2; }
  #tours { --hm: 2; }
  #tours .grid > .tile { grid-column: 1 / -1; }
  #tours .tile__media { aspect-ratio: 16 / 10; }
  #tours .grid { row-gap: var(--s-5); }
  #journal .grid > .tile { grid-column: 1 / -1; }
  #journal .tile__media { aspect-ratio: 16 / 10; }
  #journal .grid { row-gap: var(--s-5); }
  #faq .faq__item { padding: var(--s-3) 0; }
  #faq .faq__item:nth-child(n + 4) { display: none; }
  main #how[data-moment="pinned-chapters"]:not(.is-live) { min-height: calc(2 * 100lvh); }
  main #how[data-moment="pinned-chapters"]:not(.is-live) .mo-pc__visual > img { aspect-ratio: 5 / 4; max-height: none; }
  footer.closing > .wrap { row-gap: var(--s-4); }
  footer.closing .closing__cta { gap: var(--s-3); }
  footer.closing .closing__links { gap: var(--s-3); }
  footer.closing .closing__links > .grid { row-gap: var(--s-3); }
  footer.closing .stack-4 { gap: var(--s-2); }
  .footer--visit .footer__legal { gap: var(--s-1) var(--s-4); }
  .footer__legal-copy > span { flex-basis: 100%; }
}
@media (max-width: 399px) {
  .nav__bar { gap: 4px; }
  .nav__logo { font-size: 14px; gap: 5px; }
  .nav__logo .mark { width: 14px; height: 14px; }
  .nav:not(.is-open) .nav__actions .btn { padding-inline: 8px; font-size: 13px; }
}`;

const HEAD_MOTION_GUARD =
  "(function(){var d=document.documentElement;d.setAttribute('data-hw-js','1');var r=matchMedia('(prefers-reduced-motion: reduce)').matches;var s=false;try{s=!!sessionStorage.getItem('hw-intro')}catch(e){}if(r||s){d.setAttribute('data-hw-intro','seen')}setTimeout(function(){d.setAttribute('data-hw-ready','1');if(!d.getAttribute('data-hw-intro')||d.getAttribute('data-hw-intro')==='running'){d.setAttribute('data-hw-intro','done')}},2600)})();";

export default function HomeLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${hankenGrotesk.variable}`}
      data-type="service"
      data-radius="soft"
      data-buttons="block"
      data-motion=""
      suppressHydrationWarning
    >
      <head>
        <meta name="site-kind" content="other" />
        <meta name="page-type" content="service" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="stylesheet" href="/assets/system.css" />
        <link rel="stylesheet" href="/assets/ui/cards.css" />
        <link rel="stylesheet" href="/assets/motion/motion.css" />
        <link rel="stylesheet" href="/assets/layout/layout.css" />
        <style dangerouslySetInnerHTML={{ __html: DEAL_CSS }} />
        <Script id="hw-motion-guard" strategy="beforeInteractive">
          {HEAD_MOTION_GUARD}
        </Script>
        <link rel="modulepreload" href="/assets/system.js" />
        <link rel="modulepreload" href="/assets/motion/motion.js" />
        <link rel="modulepreload" href="/assets/layout/layout.js" />
      </head>
      <body suppressHydrationWarning>
        <Preloader />
        <Cursor />
        <MagneticField />
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}

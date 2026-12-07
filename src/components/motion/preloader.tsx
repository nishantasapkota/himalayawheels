"use client";

import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { EASE, INTRO_EVENT, PRELOADER, isIntroSeen } from "@/lib/motion";

const HERO_ASSETS = [
  "/assets/img/hero-layer-mountains.webp",
  "/assets/img/hero-layer-midhills.webp",
  "/assets/img/hero-layer-road.webp",
  "/assets/img/hero-layer-clouds.webp",
] as const;

function decodeImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = src;
    if (img.complete) {
      if (typeof img.decode === "function") {
        img.decode().then(() => resolve()).catch(() => resolve());
      } else {
        resolve();
      }
      return;
    }
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(() => resolve()).catch(() => resolve());
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
  });
}

function finishIntro() {
  document.documentElement.setAttribute("data-hw-intro", "done");
  try {
    sessionStorage.setItem(PRELOADER.sessionKey, "1");
  } catch {
    /* private mode: harmless */
  }
  window.dispatchEvent(new Event(INTRO_EVENT));
}

/**
 * Alpine-dark preloader that decodes fonts + all 4 hero WebP depth layers off-screen
 * before lifting via GPU-only transform, ensuring the 3-layer hero entrance starts
 * on an idle main thread with zero image-decode stutter.
 */
export function Preloader() {
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const html = document.documentElement;
      if (isIntroSeen()) {
        html.setAttribute("data-hw-intro", "seen");
        setGone(true);
        return;
      }

      html.setAttribute("data-hw-intro", "running");
      const counter = el.querySelector<HTMLElement>("[data-pl-count]");
      const bar = el.querySelector<HTMLElement>("[data-pl-bar]");
      const ridge = el.querySelector<SVGPathElement>("[data-pl-ridge]");
      const state = { value: 0 };

      let ridgeLen = 0;
      if (ridge) {
        ridgeLen = ridge.getTotalLength();
        gsap.set(ridge, { strokeDasharray: ridgeLen, strokeDashoffset: ridgeLen });
      }

      const updateProgress = (pct: number) => {
        if (counter) counter.textContent = String(Math.round(pct)).padStart(3, "0");
        if (bar) bar.style.transform = `scaleX(${pct / 100})`;
        if (ridge && ridgeLen > 0) {
          ridge.style.strokeDashoffset = String(ridgeLen * (1 - pct / 100));
        }
      };

      const totalTasks = HERO_ASSETS.length + 1;
      let completedTasks = 0;
      const bump = () => {
        completedTasks += 1;
        const target = Math.min(96, Math.round((completedTasks / totalTasks) * 96));
        gsap.to(state, {
          value: Math.max(state.value, target),
          duration: 0.35,
          ease: "power2.out",
          overwrite: "auto",
          onUpdate: () => updateProgress(state.value),
        });
      };

      const fontsPromise = (document.fonts?.ready ?? Promise.resolve()).then(bump, bump);
      const imagesPromise = Promise.all(HERO_ASSETS.map((src) => decodeImage(src).then(bump)));

      const minTimer = new Promise<void>((resolve) => setTimeout(resolve, 720));
      const maxTimer = new Promise<void>((resolve) => setTimeout(resolve, PRELOADER.maxWait * 1000));

      gsap.from("[data-pl-brand]", {
        autoAlpha: 0,
        y: 16,
        duration: 0.55,
        ease: EASE.expo,
      });

      const allReady = Promise.all([fontsPromise, imagesPromise, minTimer]);
      Promise.race([allReady, maxTimer]).then(() => {
        gsap.to(state, {
          value: 100,
          duration: 0.25,
          ease: "power2.out",
          overwrite: "auto",
          onUpdate: () => updateProgress(state.value),
          onComplete: () => {
            const exit = gsap.timeline();
            exit
              .to("[data-pl-inner]", {
                autoAlpha: 0,
                y: -14,
                duration: 0.36,
                ease: EASE.out,
              })
              .to(
                el,
                {
                  yPercent: -100,
                  duration: 0.68,
                  ease: EASE.inOut,
                },
                "-=0.14",
              )
              // Dispatch hero entrance right as curtain clears the viewport so hero Act 1 is fully visible
              .add(() => finishIntro(), "-=0.22")
              .add(() => setGone(true));
          },
        });
      });
    },
    { scope: root },
  );

  if (gone) return null;

  return (
    <div ref={root} className="hw-preloader" aria-hidden="true">
      <div className="hw-preloader__inner" data-pl-inner="">
        <div className="hw-preloader__top">
          <span className="hw-preloader__eyebrow">Himalaya Wheels</span>
          <span className="hw-preloader__eyebrow">27.7172° N · Kathmandu</span>
        </div>

        <div className="hw-preloader__center" data-pl-brand="">
          <svg
            className="hw-preloader__ridge"
            viewBox="0 0 280 54"
            width="280"
            height="54"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 48 L56 26 L88 35 L138 8 L178 30 L214 14 L276 48"
              stroke="rgba(143, 208, 255, 0.22)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              data-pl-ridge=""
              d="M4 48 L56 26 L88 35 L138 8 L178 30 L214 14 L276 48"
              stroke="#8fd0ff"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="hw-preloader__pill">
            <img
              src="/images/logo.png"
              alt=""
              width={132}
              height={71}
              style={{ display: "block", width: "126px", height: "auto" }}
            />
          </span>
        </div>

        <div className="hw-preloader__foot">
          <span className="hw-preloader__label">Loading Himalayan routes · Nepal Time</span>
          <span className="hw-preloader__count" data-pl-count="">
            000
          </span>
        </div>
      </div>

      <span className="hw-preloader__bar" data-pl-bar="" />
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 5-plane Himalayan hero backdrop with steady depth-separated photography and
 * thick volumetric golden-hour clouds drifting between the mountain planes:
 *   Plane 1 (Far):       hero-layer-mountains.webp — sky & Annapurna/Machhapuchhre peaks
 *   Plane 2 (Mid-Back):  thick drifting cumulus clouds between the snow peaks and middle hills
 *   Plane 3 (Mid):       hero-layer-midhills.webp  — transparent cutout of rocky slopes & green terraces
 *   Plane 4 (Mid-Front): lower valley clouds drifting between the terraced hills and front highway
 *   Plane 5 (Near):      hero-layer-road.webp      — transparent cutout of winding highway & 4WD cruiser
 */
export function HeroAtmosphere() {
  const backdropRef = useRef<HTMLDivElement>(null);
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(true);

  // Pause cloud compositor layers automatically once the hero scrolls out of view
  useEffect(() => {
    const el = backdropRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.02 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const paused = userPaused || !inView;

  return (
    <>
      <div
        ref={backdropRef}
        className={`hw-hero__backdrop${paused ? " is-paused" : ""}`}
        aria-hidden="true"
      >
        {/* Plane 1 (Far): Sky + Annapurna & Machhapuchhre snow peaks */}
        <div className="hw-hero__depth hw-hero__depth--far">
          <img
            className="hw-hero__bg"
            src="/assets/img/hero-layer-mountains.webp"
            alt="Snow-capped Annapurna and Machhapuchhre Himalayan peaks rising above a misty valley at golden hour"
            width={1376}
            height={768}
            fetchPriority="high"
            data-source="client"
            data-subject="vehicle-himalaya-road"
          />
        </div>

        {/* Plane 2 (Mid-Back): Thick volumetric valley clouds BETWEEN snow peaks and middle hills */}
        <div className="hw-hero__depth hw-hero__depth--clouds-far">
          <div className="hw-hero__clouds hw-hero__clouds--back">
            <div className="hw-hero__clouds-track">
              <img
                className="hw-hero__cloud-img"
                src="/assets/img/hero-layer-clouds.webp"
                alt=""
                width={1220}
                height={620}
                decoding="async"
              />
              <img
                className="hw-hero__cloud-img"
                src="/assets/img/hero-layer-clouds.webp"
                alt=""
                width={1220}
                height={620}
                decoding="async"
              />
            </div>
          </div>
        </div>

        {/* Plane 3 (Mid): Transparent cutout of middle rocky slopes & green terraced valley */}
        <div className="hw-hero__depth hw-hero__depth--mid">
          <img
            className="hw-hero__bg"
            src="/assets/img/hero-layer-midhills.webp"
            alt=""
            width={1376}
            height={768}
            fetchPriority="high"
            decoding="async"
          />
        </div>

        {/* Plane 4 (Mid-Front): Lower drifting clouds BETWEEN green terraces and front highway */}
        <div className="hw-hero__depth hw-hero__depth--clouds-near">
          <div className="hw-hero__clouds hw-hero__clouds--front">
            <div className="hw-hero__clouds-track">
              <img
                className="hw-hero__cloud-img hw-hero__cloud-img--flip"
                src="/assets/img/hero-layer-clouds.webp"
                alt=""
                width={1220}
                height={620}
                decoding="async"
              />
              <img
                className="hw-hero__cloud-img hw-hero__cloud-img--flip"
                src="/assets/img/hero-layer-clouds.webp"
                alt=""
                width={1220}
                height={620}
                decoding="async"
              />
            </div>
          </div>
        </div>

        {/* Plane 5 (Near): Transparent cutout of front winding mountain highway & dark 4WD cruiser */}
        <div className="hw-hero__depth hw-hero__depth--near">
          <img
            className="hw-hero__bg"
            src="/assets/img/hero-layer-road.webp"
            alt=""
            width={1376}
            height={768}
            fetchPriority="high"
            decoding="async"
          />
        </div>

        {/* Plane 6: Static multi-stop legibility scrim */}
        <div className="hw-hero__scrim" />
      </div>

      <button
        type="button"
        className="hw-hero__motion-toggle"
        aria-pressed={userPaused}
        aria-label={userPaused ? "Play drifting mountain clouds" : "Pause drifting mountain clouds"}
        title={userPaused ? "Play clouds" : "Pause clouds"}
        onClick={() => setUserPaused((prev) => !prev)}
      >
        {userPaused ? (
          <svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true">
            <path d="M3 2.2v7.6L9.5 6 3 2.2Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true">
            <rect x="2.5" y="2.2" width="2.4" height="7.6" rx="0.6" />
            <rect x="7.1" y="2.2" width="2.4" height="7.6" rx="0.6" />
          </svg>
        )}
      </button>
    </>
  );
}

"use client";

import { useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { EASE, SCROLL_TRIGGER } from "@/lib/motion";

export type TransferShowcaseRate = {
  id: string;
  airportCode: string;
  destinationName: string;
  vehicleLabel: string;
  durationLabel: string;
  priceLabel: string;
  bookHref: string;
  img: string;
  alt: string;
  note: string;
};

export function HomeTransfersShowcase({ rates }: { rates: TransferShowcaseRate[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  useGSAP(
    () => {
      const el = rootRef.current;
      const section = el?.closest<HTMLElement>("#transfers");
      if (!el || !section) return;

      const mm = gsap.matchMedia();

      // Unpinned GSAP + Lenis choreography: weighty entrance + continuous scrubbed photo/pass/plane parallax
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const rows = el.querySelectorAll<HTMLElement>("[data-tr-enter='row']");
        const card = el.querySelector<HTMLElement>("[data-tr-enter='card']");
        const img = el.querySelector<HTMLElement>("[data-tr-parallax]");
        const plane = el.querySelector<HTMLElement>("[data-tr-plane]");
        const pass = el.querySelector<HTMLElement>("[data-tr-pass]");

        const tl = gsap.timeline({
          defaults: { ease: EASE.out },
          scrollTrigger: {
            trigger: el,
            start: "top 82%",
            once: true,
          },
        });

        if (rows.length > 0) {
          tl.from(
            rows,
            {
              autoAlpha: 0,
              y: 26,
              duration: 0.95,
              stagger: 0.08,
              clearProps: "transform,opacity,visibility",
            },
            0,
          );
        }
        if (card) {
          tl.from(
            card,
            {
              autoAlpha: 0,
              y: 34,
              scale: 0.96,
              duration: 1.15,
              ease: EASE.expo,
              clearProps: "transform,opacity,visibility",
            },
            0.14,
          );
        }

        const scrubConfig = {
          trigger: section,
          start: "top bottom",
          end: "bottom top",
          scrub: SCROLL_TRIGGER.scrub + 0.2,
        };

        if (img) {
          gsap.fromTo(
            img,
            { yPercent: -7, scale: 1.06 },
            { yPercent: 7, scale: 1, ease: "none", scrollTrigger: scrubConfig },
          );
        }
        if (plane) {
          gsap.fromTo(plane, { x: -12 }, { x: 8, ease: "none", scrollTrigger: scrubConfig });
        }
        if (pass) {
          gsap.fromTo(pass, { y: 12 }, { y: -8, ease: "none", scrollTrigger: scrubConfig });
        }
      });

      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  if (rates.length === 0) return null;
  const active = rates[activeIdx] ?? rates[0]!;

  return (
    <div ref={rootRef} className="hw-tr">
      {/* Left: Tactile interactive route list */}
      <div className="hw-tr__list-col">
        <div className="hw-tr__perks" data-tr-enter="row">
          <span>24/7 Flight Tracking</span>
          <span>60 min Free Wait</span>
          <span>Tolls &amp; Meet-and-Greet</span>
        </div>

        <ul className="hw-tr__list" role="list">
          {rates.map((rate, idx) => {
            const isActive = idx === activeIdx;
            return (
              <li key={rate.id} data-tr-enter="row">
                <a
                  href={rate.bookHref}
                  className={`hw-tr__row${isActive ? " is-active" : ""}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onFocus={() => setActiveIdx(idx)}
                >
                  <span className="hw-tr__code" aria-hidden="true">
                    {rate.airportCode}
                  </span>
                  <span className="hw-tr__route">
                    <strong>
                      {rate.airportCode} → {rate.destinationName}
                    </strong>
                    <small>
                      {rate.vehicleLabel} · {rate.durationLabel}
                    </small>
                  </span>
                  <span className="hw-tr__price-wrap">
                    <span className="hw-tr__price">{rate.priceLabel}</span>
                    <span className="hw-tr__go" aria-hidden="true">
                      <svg viewBox="0 0 14 14" width="13" height="13" fill="none">
                        <path
                          d="M3 7h8M7.5 3.5 11 7l-3.5 3.5"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>

        <div className="hw-tr__foot" data-tr-enter="row">
          <a className="link" href="/airport-transfer">
            Compare all airport routes
          </a>
        </div>
      </div>

      {/* Right: Live destination preview card + Apple Wallet-style frosted arrival pass */}
      <div className="hw-tr__stage" data-tr-enter="card">
        <div className="hw-tr__media" data-tr-parallax="">
          {rates.map((rate, idx) => (
            <img
              key={rate.id}
              src={rate.img}
              alt={idx === activeIdx ? rate.alt : ""}
              width={960}
              height={680}
              loading={idx === 0 ? "eager" : "lazy"}
              decoding="async"
              className={`hw-tr__img${idx === activeIdx ? " is-active" : ""}`}
            />
          ))}
        </div>
        <div className="hw-tr__scrim" aria-hidden="true" />

        <div className="hw-tr__pass" data-tr-pass="">
          <div className="hw-tr__pass-top">
            <div className="hw-tr__corridor">
              <span className="hw-tr__iata">{active.airportCode}</span>
              <span className="hw-tr__flight-line" aria-hidden="true">
                <span className="hw-tr__dot" />
                <span className="hw-tr__dashes" />
                <span className="hw-tr__plane" data-tr-plane="">
                  <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                    <path d="M14.5 7.25H9.8L6.6 2H5.2l1.6 5.25H3.4L2.2 5.6H1.2l.8 2.4-.8 2.4h1l1.2-1.65h3.4L5.2 14h1.4l3.2-5.25h4.7a.75.75 0 0 0 0-1.5Z" />
                  </svg>
                </span>
              </span>
              <span className="hw-tr__dest">{active.destinationName}</span>
            </div>
            <span className="hw-tr__pass-price">{active.priceLabel}</span>
          </div>

          <div className="hw-tr__pass-bottom">
            <p className="hw-tr__pass-note">
              {active.note} · {active.durationLabel}
            </p>
            <a className="hw-tr__pass-btn" href={active.bookHref}>
              Book transfer
              <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true">
                <path
                  d="M2.5 6h7M6.5 3 9.5 6l-3 3"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

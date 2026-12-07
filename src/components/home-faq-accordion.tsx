"use client";

import { useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { EASE } from "@/lib/motion";

export type HomeFaqItem = {
  id: string;
  heading: string;
  answer: string;
};

export function HomeFaqAccordion({ items }: { items: HomeFaqItem[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  useGSAP(
    () => {
      const el = rootRef.current;
      if (!el) return;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const rows = el.querySelectorAll<HTMLElement>("[data-faq-row]");
        if (rows.length === 0) return;

        gsap.from(rows, {
          autoAlpha: 0,
          y: 20,
          duration: 0.78,
          ease: EASE.out,
          stagger: 0.07,
          clearProps: "transform,opacity,visibility",
          scrollTrigger: {
            trigger: el,
            start: "top 82%",
            once: true,
          },
        });
      });

      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  if (items.length === 0) return null;

  return (
    <div ref={rootRef} className="hw-faq__list">
      {items.map((item, idx) => {
        const isOpen = openId === item.id;
        const panelId = `hw-faq-panel-${item.id}`;
        const buttonId = `hw-faq-btn-${item.id}`;
        return (
          <div
            key={item.id}
            data-faq-row=""
            className={`hw-faq__item${isOpen ? " is-open" : ""}`}
          >
            <h3 className="hw-faq__heading">
              <button
                id={buttonId}
                type="button"
                className="hw-faq__trigger"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
              >
                <span className="hw-faq__num" aria-hidden="true">
                  0{idx + 1}
                </span>
                <span className="hw-faq__q">{item.heading}</span>
                <span className="hw-faq__icon" aria-hidden="true">
                  <svg viewBox="0 0 14 14" width="13" height="13" fill="none">
                    <path
                      d="M7 2.5v9M2.5 7h9"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className="hw-faq__panel"
            >
              <div className="hw-faq__panel-inner">
                <p className="hw-faq__a">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

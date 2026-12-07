"use client";

import { useLenis } from "./smooth-scroll";
import { LENIS } from "@/lib/motion";

/** Footer "Back to top": smooth through Lenis, then focus returns to the top of the page. */
export function BackToTop() {
  const lenis = useLenis();

  const onClick = () => {
    const done = () => {
      const top = document.getElementById("top");
      if (top) {
        if (!top.hasAttribute("tabindex")) top.setAttribute("tabindex", "-1");
        top.focus({ preventScroll: true });
      }
    };
    if (lenis) lenis.scrollTo(0, { duration: LENIS.anchorDuration + 0.4, onComplete: done });
    else {
      window.scrollTo({ top: 0 });
      done();
    }
  };

  return (
    <button type="button" className="hw-totop" onClick={onClick}>
      <span className="hw-totop__label">Back to top</span>
      <span className="hw-totop__icon" aria-hidden="true">
        <svg viewBox="0 0 12 12">
          <path d="M6 10V2M2.5 5.5 6 2l3.5 3.5" />
        </svg>
        <svg viewBox="0 0 12 12">
          <path d="M6 10V2M2.5 5.5 6 2l3.5 3.5" />
        </svg>
      </span>
    </button>
  );
}

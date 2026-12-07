"use client";

import { useEffect } from "react";

const KIT_SCRIPTS = [
  "/assets/system.js",
  "/assets/motion/motion.js",
  "/assets/layout/layout.js",
] as const;

export function HomeKitBoot() {
  useEffect(() => {
    for (const src of KIT_SCRIPTS) {
      if (document.querySelector(`script[data-kit="${src}"]`)) continue;
      const script = document.createElement("script");
      script.type = "module";
      script.src = src;
      script.dataset.kit = src;
      document.body.appendChild(script);
    }
  }, []);

  return null;
}

"use client";

import { useState } from "react";

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Two-step close for an overlay that its parent unmounts: requestClose() marks it as
// closing so the exit animation plays (`data-closing` in globals.css), and the
// panel's animationend hands over to the real onClose. No useEffect: both steps are
// event handlers. Under reduced motion there is no exit, so it closes at once.
export function useClosing(onClose) {
  const [closing, setClosing] = useState(false);

  const requestClose = () => {
    if (closing) return;
    if (prefersReducedMotion()) onClose();
    else setClosing(true);
  };

  // Only the panel's own exit counts: not its entrance, not a child's animation.
  const onAnimationEnd = (e) => {
    if (closing && e.target === e.currentTarget) onClose();
  };

  return { closing, requestClose, onAnimationEnd };
}

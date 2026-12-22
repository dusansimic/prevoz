import { useLayoutEffect } from "react";

/**
 * While enabled, sets `--vvh` and `--vvo` (height and top of the area above the
 * on-screen keyboard) on `selector`. It uses its own stylesheet, so the element
 * gets no style attribute. A zoomed page keeps the last values.
 */
export function useVisualViewport(selector: string, enabled: boolean): void {
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;
    const style = document.head.appendChild(document.createElement("style"));
    const update = () => {
      if (Math.abs(viewport.scale - 1) > 0.01) return;
      style.textContent = `${selector}{--vvh:${viewport.height}px;--vvo:${viewport.offsetTop}px}`;
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      style.remove();
    };
  }, [selector, enabled]);
}

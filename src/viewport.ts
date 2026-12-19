// Use the same CSS viewport for the camera, hit testing and projected screens.
export function gameHeight() {
  return Math.max(1, document.getElementById("stage")?.clientHeight || innerHeight);
}

// A software keyboard may shrink the visual viewport without resizing the page.
export function fitSignIn(gate: HTMLElement) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  const fit = () => {
    gate.style.top = viewport.offsetTop + "px";
    gate.style.height = viewport.height + "px";
    const field = document.activeElement;
    if (!(field instanceof HTMLInputElement) || !gate.contains(field)) return;
    const rect = field.getBoundingClientRect();
    const bottom = viewport.offsetTop + viewport.height - 12;
    if (rect.bottom > bottom) gate.scrollTop += rect.bottom - bottom;
    else if (rect.top < viewport.offsetTop) gate.scrollTop += rect.top - viewport.offsetTop;
  };
  fit();
  viewport.addEventListener("resize", fit);
  viewport.addEventListener("scroll", fit);
  gate.addEventListener("focusin", fit);
  return () => {
    viewport.removeEventListener("resize", fit);
    viewport.removeEventListener("scroll", fit);
    gate.removeEventListener("focusin", fit);
  };
}

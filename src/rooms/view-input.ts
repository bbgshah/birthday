// Own the viewport listeners for one renderer lifetime. Browser chrome, screen
// rotation and a desktop window resize can all report the same dimensions.
export function watchView(stage: HTMLElement, signal: AbortSignal, changed: () => void) {
  let width = stage.clientWidth, height = stage.clientHeight;
  const update = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h || (width === w && height === h)) return;
    width = w;
    height = h;
    changed();
  };
  const observer = new ResizeObserver(update);
  observer.observe(stage);
  signal.addEventListener("abort", () => observer.disconnect(), {once:true});
  window.addEventListener("resize", update, {signal});
}

export function typing(event: KeyboardEvent) {
  return event.target instanceof Element &&
    !!event.target.closest("input, textarea, select, [contenteditable=true], dialog[open], .aud-console");
}

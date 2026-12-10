/** A real tap on the label forwards a trusted click to Safari's native switch. */
export function mountRoomHaptics(
  stage: HTMLElement,
  takeInteractionTap: () => boolean,
  enabled: () => boolean,
): HTMLLabelElement {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.id = "room-taptic-switch";
  input.setAttribute("switch", "");
  input.setAttribute("aria-hidden", "true");
  input.tabIndex = -1;
  input.style.cssText = "position:absolute;width:1px;height:1px;visibility:hidden";
  input.addEventListener("click", event => event.stopPropagation());

  const label = document.createElement("label");
  label.htmlFor = input.id;
  label.setAttribute("aria-hidden", "true");
  // Same layer as the HDR canvas, later in paint order, below the TV iframe.
  label.style.cssText = "position:absolute;inset:0;z-index:1;-webkit-tap-highlight-color:transparent";
  label.addEventListener("click", event => {
    const interacted = takeInteractionTap();
    if (!event.isTrusted || !interacted || !enabled()) event.preventDefault();
  });
  stage.append(input, label);
  return label;
}

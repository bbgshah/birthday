// A shortest-path chair tween can end several full turns from the seat's numeric yaw.
export function seatedYaw(yaw: number, centre: number) {
  const delta = yaw - centre;
  return centre + Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(delta), Math.cos(delta))));
}

export function isLookDrag(dx: number, dy: number) {
  return Math.hypot(dx, dy) >= 12;
}
